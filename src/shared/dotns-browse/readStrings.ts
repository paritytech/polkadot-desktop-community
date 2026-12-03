import { type Hex, concat, hexToString, sliceHex } from 'viem';

import { type BlockReader } from './createStorageReader';
import { storageSlots } from './storageSlots';

type Params = {
  block: BlockReader;
  contract: Hex;
  /** The base slot of each Solidity `string`. */
  slotKeys: readonly Hex[];
  /** The longest value read. A longer one reads as `null`, so a corrupt length never reads data slots without end. */
  maxLength: number;
};

/**
 * The Solidity `string` at each base slot, in order, `null` for an unset, empty or too long one. The base slots are
 * read in one call and the data slots of the long values in another. Rejects when a long value's data slot is unset,
 * since a partial read would decode a different string.
 */
export async function readStrings({ block, contract, slotKeys, maxLength }: Params): Promise<(string | null)[]> {
  const baseWords = await block.readSlots(contract, slotKeys);
  const values = slotKeys.map((slotKey, index) => {
    const word = baseWords[index] ?? null;
    const value = word === null ? null : storageSlots.decodeBytesSlot(word, slotKey);
    if (value === null || (!value.inline && value.length > maxLength)) return null;
    return value;
  });

  const dataSlots = values.map(value =>
    value === null || value.inline
      ? []
      : Array.from({ length: Math.ceil(value.length / 32) }, (_, offset) => storageSlots.addToSlot(value.dataSlot, offset)),
  );
  const dataWords = await block.readSlots(contract, dataSlots.flat());

  let next = 0;
  return values.map((value, index) => {
    if (value === null) return null;
    if (value.inline) return hexToString(value.data);

    const count = dataSlots[index]?.length ?? 0;
    const words = dataWords.slice(next, next + count);
    next += count;
    if (words.some(word => word === null)) {
      throw new Error(`Partial storage read of a long string in ${contract} at ${slotKeys[index] ?? ''}`);
    }
    return hexToString(sliceHex(concat(words.filter(word => word !== null)), 0, value.length));
  });
}
