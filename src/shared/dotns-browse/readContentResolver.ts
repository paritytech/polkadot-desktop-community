import { type Hex, namehash } from 'viem';

import { SLOTS } from './constants';
import { type BlockReader } from './createStorageReader';
import { readStrings } from './readStrings';
import { storageSlots } from './storageSlots';

// A text record longer than this is not read, so a corrupt length never reads without end.
const MAX_TEXT_RECORD_LENGTH = 16 * 1024;

/**
 * The labels among `labels` listed by `kind`: a contenthash on their `<kind>.<label>.<tld>` subname. Only each contenthash's base slot is read, since a non-empty one is enough.
 */
export async function readKindLabels(
  block: BlockReader,
  contentResolver: Hex,
  tld: string,
  kind: string,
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

/** The `key` text record on each `<label>.<tld>`, `null` where the name has none. */
export async function readTextRecords(
  block: BlockReader,
  contentResolver: Hex,
  tld: string,
  labels: readonly string[],
  key: string,
): Promise<Map<string, string | null>> {
  const texts = await readStrings({
    block,
    contract: contentResolver,
    slotKeys: labels.map(label =>
      storageSlots.computeNestedStringMappingSlot(namehash(`${label}.${tld}`), key, SLOTS.TEXT_RECORDS),
    ),
    maxLength: MAX_TEXT_RECORD_LENGTH,
  });
  return new Map(labels.map((label, index) => [label, texts[index] ?? null]));
}
