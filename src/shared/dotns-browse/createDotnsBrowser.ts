import { type BlockReader, createStorageReader } from './createStorageReader';
import { readKindLabels, readRootManifests } from './readContentResolver';
import { type DotnsContracts, readContracts } from './readContracts';
import { readLabelStores, readNewLabels } from './readLabels';
import { type NameListReads, syncNameList } from './syncNameList';
import { type DotnsBrowserParams, type SyncNameListParams } from './types';

export type DotnsBrowser = {
  /**
   * Brings a name list up to date for one executable kind, saving after each step, so a sync cut short keeps its
   * progress. Rejects with a chain read's error, or the signal's reason, after the steps before it were saved.
   */
  syncNameList(params: SyncNameListParams): Promise<void>;
  /** The raw root manifest text on each `<label>.<tld>`, `null` where the name has none. One block for all of them. */
  readRootManifests(labels: readonly string[]): Promise<Map<string, string | null>>;
  /** Ends the chain follow and disconnects the provider. */
  destroy(): void;
};

/**
 * Browses the dotNS names of one network from the chain's raw contract storage: every label the label stores hold,
 * which of them publish an executable of a kind, and their root manifests. It finds its contracts through the
 * Registry's protocol registry, so the Registry's address is all it is configured with.
 */
export function createDotnsBrowser({ provider, registry, tld }: DotnsBrowserParams): DotnsBrowser {
  const reader = createStorageReader(provider);
  let contracts: Promise<DotnsContracts> | null = null;

  function contractsAt(block: BlockReader): Promise<DotnsContracts> {
    contracts ??= readContracts(block, registry).catch((error: unknown) => {
      contracts = null;
      throw error;
    });
    return contracts;
  }

  function atBestBlock<T>(read: (block: BlockReader, contracts: DotnsContracts) => Promise<T>): Promise<T> {
    return reader.atBestBlock(async block => read(block, await contractsAt(block)));
  }

  const reads: NameListReads = {
    readLabelStores: known => atBestBlock((block, { storeFactory }) => readLabelStores(block, storeFactory, known)),
    readNewLabels: stores => reader.atBestBlock(block => readNewLabels(block, stores, tld)),
    readKindLabels: (kind, labels) =>
      labels.length === 0
        ? Promise.resolve(new Set())
        : atBestBlock((block, { contentResolver }) => readKindLabels(block, contentResolver, tld, kind, labels)),
  };

  return {
    syncNameList: params => syncNameList({ ...params, reads }),
    readRootManifests: labels =>
      labels.length === 0
        ? Promise.resolve(new Map())
        : atBestBlock((block, { contentResolver }) => readRootManifests(block, contentResolver, tld, labels)),
    destroy: () => reader.destroy(),
  };
}
