import { type Hex, concat, hexToBigInt, keccak256, numberToHex, size, sliceHex, stringToHex } from 'viem';

// Solidity storage layout, for reading a contract's storage directly instead of calling the contract. A slot key and
// a slot's value are each a 32-byte word.

type BytesSlot = { inline: true; data: Hex } | { inline: false; length: number; dataSlot: Hex };

/** The key of a plain slot number. */
function encodeSlotKey(slot: number): Hex {
  return numberToHex(slot, { size: 32 });
}

/** For `mapping(bytes32 => T)` at slot N, key K lives at `keccak256(K ++ uint256(N))`. */
function computeMappingSlot(key: Hex, slot: number): Hex {
  return keccak256(concat([key, encodeSlotKey(slot)]));
}

/** For `mapping(bytes32 => mapping(string => T))`. Solidity hashes a string key as raw UTF-8, unpadded. */
function computeNestedStringMappingSlot(outerKey: Hex, innerKey: string, outerSlot: number): Hex {
  return keccak256(concat([stringToHex(innerKey), computeMappingSlot(outerKey, outerSlot)]));
}

/** Adds to the slot as a uint256. */
function addToSlot(slot: Hex, offset: number): Hex {
  return numberToHex(hexToBigInt(slot) + BigInt(offset), { size: 32 });
}

/** For a dynamic array at slot N, element I lives at `keccak256(uint256(N)) + I`. */
function computeArrayElementSlot(slot: number, index: number): Hex {
  return addToSlot(keccak256(encodeSlotKey(slot)), index);
}

/** The unsigned integer a word holds, as a number. Null, an unset word, is zero. */
function decodeCount(word: Hex | null): number {
  return word === null ? 0 : Number(hexToBigInt(word));
}

/** The address a word holds, right-aligned. An unset word and the zero address both mean none. */
function decodeAddress(word: Hex | null): Hex | null {
  if (word === null) return null;

  const address = sliceHex(word, 12);
  return hexToBigInt(address) === 0n ? null : address;
}

/**
 * Decodes the base slot of a Solidity `bytes` or `string`. A short value sits inline with `length * 2` in the lowest
 * byte. A long one stores `length * 2 + 1` there and leaves its data to consecutive slots from `keccak256(baseSlot)`.
 * Null when the value is empty.
 */
function decodeBytesSlot(word: Hex, baseSlotKey: Hex): BytesSlot | null {
  const value = hexToBigInt(word);

  if ((value & 1n) === 0n) {
    const length = Number(value & 0xffn) / 2;
    return length === 0 || length > size(word) ? null : { inline: true, data: sliceHex(word, 0, length) };
  }

  const length = Number((value - 1n) / 2n);
  return { inline: false, length, dataSlot: keccak256(baseSlotKey) };
}

export const storageSlots = {
  encodeSlotKey,
  computeMappingSlot,
  computeNestedStringMappingSlot,
  addToSlot,
  computeArrayElementSlot,
  decodeCount,
  decodeAddress,
  decodeBytesSlot,
};
