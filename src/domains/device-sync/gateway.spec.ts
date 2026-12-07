import {
  createExpiryAllocator,
  createInMemoryStatementStore,
  createSlotAccountProver,
  deriveSlotAccountPublicKey,
  ensureSubstrateSlotSr25519Ready,
} from '@novasamatech/statement-store';
import { substrateSlotSecretFromSeedBytes } from '@novasamatech/substrate-slot-sr25519-wasm';
import { toHex } from 'polkadot-api/utils';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { deviceSyncGateway } from './gateway';

beforeAll(ensureSubstrateSlotSr25519Ready);
afterEach(() => vi.restoreAllMocks());

const TOPIC = new Uint8Array(32).fill(2);
const CHANNEL = new Uint8Array(32).fill(3);

function setup() {
  const seed = substrateSlotSecretFromSeedBytes(new Uint8Array(32).fill(1));
  return {
    seed,
    prover: createSlotAccountProver(seed),
    allocator: createExpiryAllocator(),
    store: createInMemoryStatementStore(),
  };
}

describe('deviceSyncGateway', () => {
  it("posts a statement signed by the device's statement account", async () => {
    const { seed, prover, allocator, store } = setup();
    const data = new Uint8Array([1, 2, 3]);

    await deviceSyncGateway.postStatement({
      statementStore: store,
      prover,
      allocator,
      topic: TOPIC,
      data,
      channel: CHANNEL,
    });

    const accepted = store.acceptedStatements();
    expect(accepted).toHaveLength(1);
    const statement = accepted[0];
    expect(statement?.data).toEqual(data);
    expect(statement?.topics).toEqual([toHex(TOPIC)]);
    expect(statement?.proof).toMatchObject({
      type: 'sr25519',
      value: { signer: toHex(deriveSlotAccountPublicKey(seed)) },
    });
  });

  it('lands two posts of one run on one channel without querying the store', async () => {
    const { prover, allocator, store } = setup();
    const querySpy = vi.spyOn(store, 'queryStatements');
    const warnSpy = vi.spyOn(console, 'warn');
    const base = { statementStore: store, prover, allocator, topic: TOPIC, channel: CHANNEL };

    await deviceSyncGateway.postStatement({ ...base, data: new Uint8Array([1]) });
    await deviceSyncGateway.postStatement({ ...base, data: new Uint8Array([2]) });

    const accepted = store.acceptedStatements();
    expect(accepted).toHaveLength(2);
    expect(accepted[1]?.expiry).toBeGreaterThan(accepted[0]?.expiry ?? 0n);
    expect(querySpy).not.toHaveBeenCalled();
    expect(warnSpy).not.toHaveBeenCalled();
  });

  it('streams statements posted after subscribing', async () => {
    const { prover, allocator, store } = setup();
    const data = new Uint8Array([4, 5]);
    const received: { topic: Uint8Array; data: Uint8Array }[] = [];
    const subscription = deviceSyncGateway.subscribeStatementTopic(store, TOPIC).subscribe(v => received.push(v));

    await deviceSyncGateway.postStatement({
      statementStore: store,
      prover,
      allocator,
      topic: TOPIC,
      data,
      channel: CHANNEL,
    });

    subscription.unsubscribe();
    expect(received).toEqual([{ topic: TOPIC, data }]);
  });

  it('unsubscribes from the store on teardown', () => {
    const { store } = setup();
    const subscription = deviceSyncGateway.subscribeStatementTopic(store, TOPIC).subscribe();
    expect(store.activeSubscriptions()).toBe(1);

    subscription.unsubscribe();

    expect(store.activeSubscriptions()).toBe(0);
  });
});
