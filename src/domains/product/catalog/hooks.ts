import { dependentRead, useRead } from '@/shared/hooks';
import { useActiveEnvironment } from '@/domains/application';
import { useDotNsTld } from '../dotns/hooks';
import { type ExecutableKind } from '../product/manifest/constants';

import { catalogListingsResource } from './resource';
import { type CatalogListing, type CatalogSnapshot } from './types';

const EMPTY_SNAPSHOT: CatalogSnapshot = { listings: [], syncing: false };

/**
 * The published products of `kind` on the active network, read only while `enabled`. `data` grows while the catalog
 * syncs, and `pending` holds until the first listing shows or the sync ends with none.
 */
export function useCatalogListings(kind: ExecutableKind, enabled: boolean) {
  // Env and TLD resolution live in the React binding, not the resource.
  const environment = useActiveEnvironment();
  const tld = useDotNsTld();
  const env = environment.data;
  // An unsettled TLD is a guess, and every base name a listing carries is built from it.
  const params = enabled && env && !tld.pending && !tld.error ? { environment: env, tld: tld.data, kind } : null;

  const result = dependentRead(useRead(catalogListingsResource, { params, defaultValue: EMPTY_SNAPSHOT }), tld, {
    enabled,
  });
  const listings: CatalogListing[] = result.data.listings;

  return {
    data: listings,
    syncing: result.data.syncing,
    pending: result.pending || (result.data.syncing && listings.length === 0),
    error: result.error,
    refresh: result.refresh,
  };
}
