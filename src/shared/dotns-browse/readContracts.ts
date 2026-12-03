import { type Hex, stringToHex } from 'viem';

import { CONTENT_RESOLVER_NAME, SLOTS, STORE_FACTORY_NAME } from './constants';
import { type BlockReader } from './createStorageReader';
import { storageSlots } from './storageSlots';

export type DotnsContracts = {
  storeFactory: Hex;
  contentResolver: Hex;
};

/**
 * The dotNS contracts the browser reads, from the protocol registry the Registry holds. Rejects when the Registry
 * holds no protocol registry or the protocol registry lists either contract under no address.
 */
export async function readContracts(block: BlockReader, registry: Hex): Promise<DotnsContracts> {
  const [registryWord = null] = await block.readSlots(registry, [storageSlots.encodeSlotKey(SLOTS.REGISTRY_PROTOCOL_REGISTRY)]);
  const protocolRegistry = storageSlots.decodeAddress(registryWord);
  if (protocolRegistry === null) throw new Error(`dotNS registry ${registry} holds no protocol registry`);

  // The protocol registry keys a contract by `bytes32` of its name: the ASCII, right-padded with zeros.
  const names = [STORE_FACTORY_NAME, CONTENT_RESOLVER_NAME];
  const words = await block.readSlots(
    protocolRegistry,
    names.map(name => storageSlots.computeMappingSlot(stringToHex(name, { size: 32 }), SLOTS.PROTOCOL_REGISTRY_ADDRESSES)),
  );
  const [storeFactory, contentResolver] = words.map(word => storageSlots.decodeAddress(word));
  if (!storeFactory || !contentResolver) {
    throw new Error(
      `dotNS protocol registry ${protocolRegistry} lists no ${storeFactory ? CONTENT_RESOLVER_NAME : STORE_FACTORY_NAME}`,
    );
  }

  return { storeFactory, contentResolver };
}
