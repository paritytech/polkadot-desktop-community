import { type Hex, namehash } from 'viem';

import { ROOT_MANIFEST_KEY, SLOTS } from './constants';
import { type BlockReader } from './createStorageReader';
import { readStrings } from './readStrings';
import { storageSlots } from './storageSlots';
import { type ExecutableKind } from './types';

// A manifest is a small JSON document. A longer value is not read, so a corrupt length never reads without end.
const MAX_MANIFEST_LENGTH = 16 * 1024;

/**
 * The labels among `labels` that publish an executable of `kind`: a contenthash on their `<kind>.<label>.<tld>`
 * subname. Only each contenthash's base slot is read, since a non-empty one is enough.
 */
export async function readKindLabels(
  block: BlockReader,
  contentResolver: Hex,
  tld: string,
  kind: ExecutableKind,
  labels: readonly string[],
): Promise<Set<string>> {
  const slotKeys = labels.map(label => storageSlots.computeMappingSlot(namehash(`${kind}.${label}.${tld}`), SLOTS.CONTENTHASH));
  const words = await block.readSlots(contentResolver, slotKeys);

  return new Set(
    labels.filter((_, index) => {
      const word = words[index] ?? null;
      const slotKey = slotKeys[index];
      return word !== null && slotKey !== undefined && storageSlots.decodeBytesSlot(word, slotKey) !== null;
    }),
  );
}

/** The raw root manifest text on each `<label>.<tld>`, `null` where the name has none. */
export async function readRootManifests(
  block: BlockReader,
  contentResolver: Hex,
  tld: string,
  labels: readonly string[],
): Promise<Map<string, string | null>> {
  const texts = await readStrings({
    block,
    contract: contentResolver,
    slotKeys: labels.map(label =>
      storageSlots.computeNestedStringMappingSlot(namehash(`${label}.${tld}`), ROOT_MANIFEST_KEY, SLOTS.TEXT_RECORDS),
    ),
    maxLength: MAX_MANIFEST_LENGTH,
  });
  return new Map(labels.map((label, index) => [label, texts[index] ?? null]));
}
