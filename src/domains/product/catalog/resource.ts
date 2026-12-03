import { chunk } from 'lodash-es';
import { Observable, of } from 'rxjs';

import { createStreamResource } from '@/shared/resource';
import { createAsyncTaskPool } from '@/shared/utils';
import { type Environment } from '@/domains/application';
import { type ExecutableKind } from '../product/manifest/constants';

import { MANIFEST_CHUNK } from './constants';
import { catalogGateway } from './gateway';
import { nameListRepository } from './repository';
import { type NameListRow } from './schemas';
import { catalogService } from './service';
import { type CatalogSnapshot } from './types';

type Params = {
  environment: Environment;
  /** The network TLD, leading dot included. */
  tld: string;
  kind: ExecutableKind;
};

// One sync at a time per name list row, so a sync of one kind never saves over the progress of another kind's.
const syncQueue = createAsyncTaskPool({ poolSize: 1 });

function catalogKey({ environment, kind }: Params): string {
  return `catalog:${catalogService.nameListIdOf(environment)}:${kind}`;
}

/**
 * Shows the stored listings at once, then brings the name list up to date on the chain, showing each saved step. A
 * listed label shows once its root manifest is read, and a manifest read over a day ago is read again after the names.
 * A sync failure fails the read only when there is nothing to show, since the stored listings stand without it.
 */
async function syncCatalog(
  { environment, tld, kind }: Params,
  signal: AbortSignal,
  emit: (snapshot: CatalogSnapshot) => void,
): Promise<void> {
  const id = catalogService.nameListIdOf(environment);
  let row: NameListRow = (await nameListRepository.get(id)) ?? catalogService.emptyNameList(id);
  const show = (syncing: boolean) => emit({ listings: catalogService.listingsOf(row, kind, tld), syncing });

  show(true);
  const browser = catalogGateway.openBrowser(environment, tld);

  async function save(next: NameListRow) {
    signal.throwIfAborted();
    row = next;
    await nameListRepository.put(row);
    show(true);
  }

  async function readManifests(labels: string[]) {
    for (const batch of chunk(labels, MANIFEST_CHUNK)) {
      signal.throwIfAborted();
      const texts = await browser.readRootManifests(batch);
      await save(catalogService.withManifests(row, texts, Date.now()));
    }
  }

  try {
    await browser.syncNameList({
      kind,
      stored: row.nameList,
      signal,
      save: async nameList => {
        await save({ ...row, nameList });
        await readManifests(catalogService.unreadManifestLabels(row, kind));
      },
    });
    await readManifests(catalogService.staleManifestLabels(row, kind, Date.now()));
  } catch (error) {
    if (signal.aborted || catalogService.listingsOf(row, kind, tld).length === 0) throw error;
    console.warn(`[catalog] the ${kind} sync failed; the stored listings stand`, error);
  } finally {
    browser.destroy();
  }

  show(false);
}

/**
 * The published products of one executable kind on the environment's dotNS deployment, as a stream of snapshots that
 * completes once the sync ends. Unsubscribing stops the sync, which resumes from its last saved step on the next read.
 */
export const catalogListingsResource = createStreamResource<Params>({
  key: catalogKey,
})
  .subscribe<CatalogSnapshot>(
    params =>
      new Observable<CatalogSnapshot>(subscriber => {
        const controller = new AbortController();
        syncQueue
          .call(() => syncCatalog(params, controller.signal, snapshot => subscriber.next(snapshot)), {
            pool: catalogService.nameListIdOf(params.environment),
            signal: controller.signal,
          })
          .then(
            () => subscriber.complete(),
            (error: unknown) => {
              if (!controller.signal.aborted) subscriber.error(error);
            },
          );

        return () => controller.abort();
      }),
  )
  .mock(() => of({ listings: [], syncing: false }))
  .build();
