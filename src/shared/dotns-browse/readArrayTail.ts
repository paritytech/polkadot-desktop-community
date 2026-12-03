import { type Hex } from 'viem';

import { type BlockReader } from './createStorageReader';
import { storageSlots } from './storageSlots';

type Params = {
  block: BlockReader;
  contract: Hex;
  /** The slot of a Solidity dynamic array, which holds its length. */
  slot: number;
  /** The first element to read. */
  from: number;
  /** The most elements to read. */
  limit?: number;
};

/**
 * The words of the array's elements from `from` on, at most `limit` of them, `null` for an unset one. No element is
 * read when the length is at or below `from`.
 */
export async function readArrayTail({
  block,
  contract,
  slot,
  from,
  limit = Number.POSITIVE_INFINITY,
}: Params): Promise<(Hex | null)[]> {
  const [countWord = null] = await block.readSlots(contract, [storageSlots.encodeSlotKey(slot)]);
  const end = Math.min(storageSlots.decodeCount(countWord), from + limit);
  if (end <= from) return [];

  const elementSlots = Array.from({ length: end - from }, (_, offset) =>
    storageSlots.computeArrayElementSlot(slot, from + offset),
  );
  return block.readSlots(contract, elementSlots);
}
