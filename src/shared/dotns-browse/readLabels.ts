import { type Hex, zeroAddress } from 'viem';

import { SLOTS } from './constants';
import { type BlockReader } from './createStorageReader';
import { MAX_LABEL_LENGTH, isValidDotLabel } from './dotLabel';
import { readArrayTail } from './readArrayTail';
import { readStrings } from './readStrings';
import { storageSlots } from './storageSlots';
import { type LabelStoreCursor } from './types';

// A store holds up to a few thousand entries, so one read takes a slice of each, and its caller can save what it read
// before the next slice. A read holds its block pinned while the follow serves a few keys per round trip, and a server
// may end a follow whose block stays pinned too long, so a slice stays small.
const MAX_ENTRIES_PER_READ = 32;

/** The addresses of the label stores at index `known` and above, in creation order. */
export async function readLabelStores(block: BlockReader, storeFactory: Hex, known: number): Promise<Hex[]> {
  const words = await readArrayTail({ block, contract: storeFactory, slot: SLOTS.STORE_FACTORY_LABEL_STORES, from: known });
  // An unset element reads as the zero address, so each position keeps its entry.
  return words.map(word => storageSlots.decodeAddress(word) ?? zeroAddress);
}

/** The names of a slice of the entries a store added past its cursor, in entry order, with the cursor moved past it. */
async function readStoreNames(
  block: BlockReader,
  store: LabelStoreCursor,
  maxNameLength: number,
): Promise<{ cursor: LabelStoreCursor; names: string[] }> {
  const labelhashes = await readArrayTail({
    block,
    contract: store.address,
    slot: SLOTS.LABEL_STORE_LABEL_LIST,
    from: store.read,
    limit: MAX_ENTRIES_PER_READ,
  });
  const names = await readStrings({
    block,
    contract: store.address,
    slotKeys: labelhashes.flatMap(labelhash =>
      labelhash === null ? [] : [storageSlots.computeMappingSlot(labelhash, SLOTS.LABEL_STORE_LABELS)],
    ),
    maxLength: maxNameLength,
  });

  return {
    cursor: { address: store.address, read: store.read + labelhashes.length },
    names: names.filter(name => name !== null),
  };
}

/**
 * Each store's cursor moved past a slice of its new entries, and the second-level labels under `tld` among those
 * entries, deduped in first-seen order. A cursor stops short of its store's entry count while more entries wait, so a
 * caller reads again until no cursor moves.
 */
export async function readNewLabels(
  block: BlockReader,
  stores: readonly LabelStoreCursor[],
  tld: string,
): Promise<{ stores: LabelStoreCursor[]; labels: string[] }> {
  const suffix = `.${tld}`;
  // No second-level name is longer, and a corrupt length must not read data slots without end.
  const maxNameLength = MAX_LABEL_LENGTH + suffix.length;
  // Every store settles before the merge, so the first failing store decides the error and the pin outlives every
  // read.
  const settled = await Promise.allSettled(stores.map(store => readStoreNames(block, store, maxNameLength)));

  const cursors: LabelStoreCursor[] = [];
  const labels = new Set<string>();
  for (const result of settled) {
    if (result.status === 'rejected') throw result.reason;

    cursors.push(result.value.cursor);
    for (const name of result.value.names) {
      const label = name.slice(0, -suffix.length);
      if (name.endsWith(suffix) && isValidDotLabel(label)) labels.add(label);
    }
  }

  return { stores: cursors, labels: [...labels] };
}
