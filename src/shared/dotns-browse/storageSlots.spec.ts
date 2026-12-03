import { keccak256, numberToHex, padHex } from 'viem';
import { describe, expect, it } from 'vitest';

import { storageSlots } from './storageSlots';

const word = (hex: `0x${string}`) => padHex(hex, { size: 32, dir: 'right' });

describe('storageSlots', () => {
  it('computes the first element of the array at slot 0 as keccak256(uint256(0))', () => {
    expect(storageSlots.computeArrayElementSlot(0, 0)).toBe('0x290decd9548b62a8d60345a988386fc84ba6bc95484008f6362f93160ef3e563');
  });

  it('steps an array element past a carry into the next byte', () => {
    const base = keccak256(numberToHex(5, { size: 32 }));
    const expected = numberToHex(BigInt(base) + 256n, { size: 32 });

    expect(storageSlots.computeArrayElementSlot(5, 256)).toBe(expected);
  });

  it('computes a mapping slot as keccak256 of the key and the slot number', () => {
    const key = numberToHex(1, { size: 32 });
    const expected = keccak256(`${key}${numberToHex(2, { size: 32 }).slice(2)}`);

    expect(storageSlots.computeMappingSlot(key, 2)).toBe(expected);
  });

  it('reads short bytes held inline in their slot', () => {
    // 3 bytes, so the lowest byte holds 3 * 2.
    const slot: `0x${string}` = `0x${word('0xaabbcc').slice(2, -2)}06`;

    expect(storageSlots.decodeBytesSlot(slot, numberToHex(0, { size: 32 }))).toEqual({ inline: true, data: '0xaabbcc' });
  });

  it('reads a long bytes slot as its length and the slot its data starts at', () => {
    const base = numberToHex(7, { size: 32 });
    // 40 bytes, so the slot holds 40 * 2 + 1.
    const slot = numberToHex(81, { size: 32 });

    expect(storageSlots.decodeBytesSlot(slot, base)).toEqual({ inline: false, length: 40, dataSlot: keccak256(base) });
  });

  it('reads an empty bytes slot as none', () => {
    expect(storageSlots.decodeBytesSlot(numberToHex(0, { size: 32 }), numberToHex(0, { size: 32 }))).toBeNull();
  });

  it('reads the zero address and an unset word as no address', () => {
    expect(storageSlots.decodeAddress(numberToHex(0, { size: 32 }))).toBeNull();
    expect(storageSlots.decodeAddress(null)).toBeNull();
    expect(storageSlots.decodeAddress(numberToHex(0xabn, { size: 32 }))).toBe('0x00000000000000000000000000000000000000ab');
  });
});
