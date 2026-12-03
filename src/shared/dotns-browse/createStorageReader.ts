import { type JsonRpcProvider } from '@polkadot-api/json-rpc-provider';
import { Blake2256, Bytes, Struct, Twox128, Variant, _void } from '@polkadot-api/substrate-bindings';
import {
  type FollowEventWithoutRuntime,
  OperationInaccessibleError,
  OperationLimitError,
  createClient,
} from '@polkadot-api/substrate-client';
import { mergeUint8 } from 'polkadot-api/utils';
import { type Hex, bytesToHex, hexToBytes, isHex } from 'viem';

import { createAsyncTaskPool } from '@/shared/utils';

// Revive contract slots read straight from `chainHead_v1_storage`, with no runtime call or metadata: the contract's
// `trie_id` from `Revive.AccountInfoOf` in the main trie, then each slot from that child trie. A runtime call per
// slot (`ReviveApi.get_storage`) costs a Wasm execution each, which a crawl of thousands of slots cannot afford.

/** The reads of one block, which stays pinned while they run. */
export type BlockReader = {
  /**
   * Each slot of a contract, in the order of `slotKeys`, `null` for an unset one, every one `null` when the address
   * holds no contract.
   */
  readSlots(contract: Hex, slotKeys: readonly Hex[]): Promise<(Hex | null)[]>;
};

export type StorageReader = {
  /**
   * Runs `read` against the best block, pinned until `read` settles. Rejects with the follow's error once it stopped,
   * and otherwise with `read`'s own error.
   */
  atBestBlock<T>(read: (block: BlockReader) => Promise<T>): Promise<T>;
  /** Ends the follow and disconnects the provider. */
  destroy(): void;
};

type Pin = { count: number; retired: boolean };

// A full node runs 16 operations of one follow at once and smoldot 32, so the pool fits the smaller limit.
const MAX_OPERATIONS = 16;
// A light client answers `operationInaccessible` until a peer served the proof, and a server refuses an operation
// while its follow runs too many. A read retries those for 30 s from when it was asked for.
const RETRY_WINDOW_MS = 30_000;
const RETRY_DELAY_MS = 750;

const ACCOUNT_INFO_PREFIX = mergeUint8([
  Twox128(new TextEncoder().encode('Revive')),
  Twox128(new TextEncoder().encode('AccountInfoOf')),
]);

// `AccountInfo.account_type`, the value's first field. A `Contract`'s `ContractInfo` starts with `trie_id`, and the
// fields after it are not needed, so they are left undecoded.
const accountTypeCodec = Variant({ Contract: Struct({ trieId: Bytes() }), EOA: _void });

function accountInfoKey(contract: Hex): Hex {
  // `AccountInfoOf` uses the Identity hasher.
  return bytesToHex(mergeUint8([ACCOUNT_INFO_PREFIX, hexToBytes(contract)]));
}

function childSlotKey(slotKey: Hex): Hex {
  return bytesToHex(Blake2256(hexToBytes(slotKey)));
}

function isRetried(error: unknown): boolean {
  return error instanceof OperationInaccessibleError || error instanceof OperationLimitError;
}

/** Opens one `chainHead` follow, without runtime, over `provider`, which the reader owns from then on. */
export function createStorageReader(provider: JsonRpcProvider): StorageReader {
  const client = createClient(provider);
  const operations = createAsyncTaskPool({ poolSize: MAX_OPERATIONS });
  const pins = new Map<string, Pin>();
  const waiters: { resolve: VoidFunction; reject: (error: unknown) => void }[] = [];

  let bestHash: string | null = null;
  let newestFinalized: string | null = null;
  let stopped: unknown = null;

  const follow = client.chainHead(false, onFollowEvent, error => stop(error));

  function stop(error: unknown) {
    if (stopped !== null) return;
    stopped = error;
    for (const waiter of waiters.splice(0)) waiter.reject(error);
  }

  function unpin(hashes: string[]) {
    if (hashes.length === 0 || stopped !== null) return;
    // A refused unpin only leaves a pin behind until the follow ends.
    follow.unpin(hashes).catch((error: unknown) => console.warn('[dotns-browse] unpin refused', error));
  }

  function onFollowEvent(event: FollowEventWithoutRuntime) {
    switch (event.type) {
      case 'initialized': {
        const newest = event.finalizedBlockHashes.at(-1) ?? null;
        if (newest === null) {
          stop(new Error('chainHead follow initialized with no finalized block'));
          return;
        }
        bestHash = newest;
        newestFinalized = newest;
        unpin(event.finalizedBlockHashes.slice(0, -1));
        for (const waiter of waiters.splice(0)) waiter.resolve();
        return;
      }
      case 'bestBlockChanged':
        bestHash = event.bestBlockHash;
        return;
      case 'finalized': {
        // Reads only target the best block, a descendant of the newest finalized one, so a block finality leaves
        // behind or prunes is unpinned once no read holds it.
        const behind = newestFinalized === null ? [] : [newestFinalized];
        const left = [...behind, ...event.finalizedBlockHashes.slice(0, -1), ...event.prunedBlockHashes];
        newestFinalized = event.finalizedBlockHashes.at(-1) ?? newestFinalized;
        const free: string[] = [];
        for (const hash of left) {
          const pin = pins.get(hash);
          if (pin) pin.retired = true;
          else free.push(hash);
        }
        unpin(free);
        return;
      }
      case 'newBlock':
        return;
    }
  }

  function whenReady(): Promise<void> {
    if (stopped !== null) return Promise.reject(stopped);
    if (bestHash !== null) return Promise.resolve();
    return new Promise((resolve, reject) => waiters.push({ resolve, reject }));
  }

  async function readValue(hash: string, key: Hex, childTrie: Hex | null): Promise<Hex | null> {
    const started = Date.now();
    for (;;) {
      try {
        return await operations.call(async () => {
          if (stopped !== null) throw stopped;
          const value = await follow.storage(hash, 'value', key, childTrie);
          if (value !== null && !isHex(value)) throw new Error(`chainHead storage answered a non-hex value: ${value}`);
          return value;
        });
      } catch (error) {
        if (!isRetried(error) || Date.now() - started >= RETRY_WINDOW_MS) throw error;
        await new Promise(resolve => setTimeout(resolve, RETRY_DELAY_MS));
      }
    }
  }

  function createBlockReader(hash: string): BlockReader {
    const trieIds = new Map<Hex, Promise<Hex | null>>();

    function trieIdOf(contract: Hex): Promise<Hex | null> {
      const known = trieIds.get(contract);
      if (known) return known;

      const read = readValue(hash, accountInfoKey(contract), null).then(accountInfo => {
        if (accountInfo === null) return null;
        const accountType = accountTypeCodec.dec(accountInfo);
        return accountType.type === 'Contract' ? bytesToHex(accountType.value.trieId) : null;
      });
      trieIds.set(contract, read);
      return read;
    }

    return {
      async readSlots(contract, slotKeys) {
        if (slotKeys.length === 0) return [];
        const trieId = await trieIdOf(contract);
        if (trieId === null) return slotKeys.map(() => null);

        // smoldot before 4.0.0 leaks an operation slot for each extra key of a multi-key storage call, so every key
        // is a call of its own. Every read settles before the values return, so the pin outlives each of them.
        const settled = await Promise.allSettled(slotKeys.map(key => readValue(hash, childSlotKey(key), trieId)));
        return settled.map(result => {
          if (result.status === 'rejected') throw result.reason;
          return result.value;
        });
      },
    };
  }

  function release(hash: string) {
    const pin = pins.get(hash);
    if (!pin) return;
    if (pin.count > 1) {
      pin.count -= 1;
      return;
    }
    pins.delete(hash);
    if (pin.retired) unpin([hash]);
  }

  return {
    async atBestBlock(read) {
      await whenReady();
      const hash = bestHash;
      if (hash === null || stopped !== null) throw stopped ?? new Error('chainHead follow is not ready');

      const pin = pins.get(hash);
      if (pin) pin.count += 1;
      else pins.set(hash, { count: 1, retired: false });

      try {
        return await read(createBlockReader(hash));
      } finally {
        release(hash);
      }
    },
    destroy() {
      stop(new Error('dotNS storage reader destroyed'));
      try {
        follow.unfollow();
      } finally {
        client.destroy();
      }
    },
  };
}
