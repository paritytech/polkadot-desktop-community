import 'fake-indexeddb/auto';

import { x25519 } from '@noble/curves/ed25519.js';
import {
  createInMemoryStatementStore,
  deriveSlotAccountPublicKey,
  ensureSubstrateSlotSr25519Ready,
} from '@novasamatech/statement-store';
import { substrateSlotSecretFromSeedBytes } from '@novasamatech/substrate-slot-sr25519-wasm';
import { toHex } from 'polkadot-api/utils';
import { Subject } from 'rxjs';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { type DeviceIdentity, type UserIdentity } from '@/domains/device';

import { deviceSyncDatabase, deviceSyncRepository } from './repository';
import { type DeviceSyncIdentity, startDeviceSyncIfReady, startDeviceSyncOnIdentity } from './wiring';

beforeAll(ensureSubstrateSlotSr25519Ready);

// Minimal identity pair whose identifying byte fields derive from `seed`, so two
// calls with the same seed produce content-equal (but reference-distinct)
// objects — modelling the core reporting the SAME session again.
function makeIdentity(seed: number, deviceSeed = 1): DeviceSyncIdentity {
  const bytes = (tag: number) => new Uint8Array([seed, tag, 0, 0]);
  const deviceBytes = (tag: number) => new Uint8Array([deviceSeed, tag, 0, 0]);

  return {
    userIdentity: makeUserIdentity(bytes),
    device: {
      statementAccountSeed: deviceBytes(1),
      statementAccountPublicKey: deviceBytes(2),
      encryptionPrivateKey: deviceBytes(3),
      encryptionPublicKey: deviceBytes(4),
    },
  };
}

function makeUserIdentity(bytes: (tag: number) => Uint8Array): UserIdentity {
  return {
    identityChatPublicKey: bytes(1),
    identityChatPrivateKey: bytes(2),
    identitySr25519PublicKey: bytes(3),
    rootSr25519PublicKey: bytes(4),
    peerDeviceEncPubKey: bytes(5),
    peerDeviceStatementAccountId: bytes(6),
    ssoEncPubKey: bytes(7),
  };
}

// A controllable `start`: each call returns a deferred so a test can keep a
// start "in flight" while a newer identity arrives, then resolve it. Captures
// the AbortSignal handed to it so a test can assert it was aborted on supersession.
function deferredStart() {
  const stop = vi.fn();
  let signal: AbortSignal | undefined;
  let resolve!: () => void;
  const promise = new Promise<void>(r => {
    resolve = r;
  });
  const start = vi.fn(async (_identity: DeviceSyncIdentity, abortSignal: AbortSignal) => {
    signal = abortSignal;
    await promise;
    return stop;
  });

  return { start, stop, resolve, getSignal: () => signal };
}

describe('startDeviceSyncOnIdentity', () => {
  it('starts once when the SAME identity is emitted twice', async () => {
    const identity$ = new Subject<DeviceSyncIdentity | null>();
    const start = vi.fn(async () => vi.fn());

    startDeviceSyncOnIdentity({ identity$, start });

    identity$.next(makeIdentity(1));
    identity$.next(makeIdentity(1)); // distinct object, equal bytes
    await Promise.resolve();

    expect(start).toHaveBeenCalledTimes(1);
  });

  it('starts a second run when the device statement key changes under the same user identity', async () => {
    const identity$ = new Subject<DeviceSyncIdentity | null>();
    const start = vi.fn(async () => vi.fn());

    startDeviceSyncOnIdentity({ identity$, start });

    identity$.next(makeIdentity(1, 1));
    identity$.next(makeIdentity(1, 2));
    await Promise.resolve();

    expect(start).toHaveBeenCalledTimes(2);
  });

  it('aborts an in-flight start the moment a newer identity supersedes it', async () => {
    const identity$ = new Subject<DeviceSyncIdentity | null>();
    const first = deferredStart();
    const second = deferredStart();
    const start = vi
      .fn<(identity: DeviceSyncIdentity, signal: AbortSignal) => Promise<() => void>>()
      .mockImplementationOnce(first.start)
      .mockImplementationOnce(second.start);

    startDeviceSyncOnIdentity({ identity$, start });

    identity$.next(makeIdentity(1));
    expect(first.getSignal()?.aborted).toBe(false);

    identity$.next(makeIdentity(2)); // supersedes before first resolves
    expect(start).toHaveBeenCalledTimes(2);

    // The superseded in-flight start is aborted immediately — so a cancellable
    // orchestrator never reaches its spawn/submit, avoiding two live submitters.
    expect(first.getSignal()?.aborted).toBe(true);
    expect(second.getSignal()?.aborted).toBe(false);

    // First resolves AFTER being superseded — its stop is still invoked.
    first.resolve();
    await Promise.resolve();
    await Promise.resolve();
    expect(first.stop).toHaveBeenCalledTimes(1);

    // Second is the sole live orchestrator.
    second.resolve();
    await Promise.resolve();
    expect(second.stop).not.toHaveBeenCalled();
  });

  it('stops the orchestrator when identity clears to null', async () => {
    const identity$ = new Subject<DeviceSyncIdentity | null>();
    const { start, stop, resolve } = deferredStart();

    startDeviceSyncOnIdentity({ identity$, start });

    identity$.next(makeIdentity(1));
    resolve();
    await Promise.resolve();
    await Promise.resolve();

    identity$.next(null);
    expect(stop).toHaveBeenCalledTimes(1);
  });
});

// The configuration of every RTCPeerConnection built, in order.
let rtcConfigs: (RTCConfiguration | undefined)[] = [];

class FakeRtc extends EventTarget {
  localDescription = null;
  remoteDescription = null;
  signalingState: RTCSignalingState = 'stable';
  iceConnectionState: RTCIceConnectionState = 'new';
  // The data channel stays 'connecting' and never opens: the run stops before any handshake would finish.
  createDataChannel = vi.fn(() => ({
    label: 'sync',
    readyState: 'connecting',
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    send: vi.fn(),
    close: vi.fn(),
  }));
  createOffer = vi.fn(() => Promise.resolve({ type: 'offer' as const, sdp: 'fake' }));
  createAnswer = vi.fn(() => Promise.resolve({ type: 'answer' as const, sdp: 'fake' }));
  setLocalDescription = vi.fn(async () => {});
  setRemoteDescription = vi.fn(async () => {});
  addIceCandidate = vi.fn(async () => {});
  close = vi.fn();

  constructor(config?: RTCConfiguration) {
    super();
    rtcConfigs.push(config);
  }
}

const OWN_ENC_PRIV = new Uint8Array(32).fill(0x10);
const PEER_ENC_PUB = x25519.getPublicKey(new Uint8Array(32).fill(0x20));
// Above every derived statement account id, so this device is the initiator.
const INITIATOR_PEER_ID = new Uint8Array(32).fill(0xff);
// Below every derived statement account id, so this device is the acceptor.
const ACCEPTOR_PEER_ID = new Uint8Array(32);

function makeDevice(): DeviceIdentity {
  const seed = substrateSlotSecretFromSeedBytes(new Uint8Array(32).fill(1));

  return {
    statementAccountSeed: seed,
    statementAccountPublicKey: deriveSlotAccountPublicKey(seed),
    encryptionPrivateKey: OWN_ENC_PRIV,
    encryptionPublicKey: x25519.getPublicKey(OWN_ENC_PRIV),
  };
}

function makePairedIdentity(peerDeviceStatementAccountId: Uint8Array): UserIdentity {
  return { ...makeIdentity(1).userIdentity, peerDeviceStatementAccountId, peerDeviceEncPubKey: PEER_ENC_PUB };
}

describe('startDeviceSyncIfReady', () => {
  beforeEach(async () => {
    rtcConfigs = [];
    // @ts-expect-error global injection for test
    globalThis.RTCPeerConnection = FakeRtc;
    await deviceSyncDatabase.knownUserDevices.clear();
    await deviceSyncDatabase.syncConnectionMeta.clear();
  });

  it('seeds the paired wallet device as the first peer', async () => {
    const stop = await startDeviceSyncIfReady({
      device: makeDevice(),
      userIdentity: makePairedIdentity(INITIATOR_PEER_ID),
      statementStore: createInMemoryStatementStore(),
      resolveConsumerInfo: () => Promise.resolve(null),
      readIceConfig: () => Promise.resolve({}),
    });

    expect(await deviceSyncRepository.get(toHex(INITIATOR_PEER_ID))).toMatchObject({
      encryptionPublicKey: toHex(PEER_ENC_PUB),
      status: 'active',
    });
    stop();
  });

  it("opens the wallet device's peer connection with the TURN server the reader returns", async () => {
    const TURN = { urls: ['turn:turn.example.test:3478'], username: 'u', credential: 'p' };
    const stop = await startDeviceSyncIfReady({
      device: makeDevice(),
      userIdentity: makePairedIdentity(INITIATOR_PEER_ID),
      statementStore: createInMemoryStatementStore(),
      resolveConsumerInfo: () => Promise.resolve(null),
      readIceConfig: () => Promise.resolve({ turnServer: TURN }),
    });

    expect(rtcConfigs[0]?.iceServers).toContainEqual(TURN);
    stop();
  });

  it("posts its first signaling statement signed by the device's statement account", async () => {
    // An acceptor with a persisted attempt sends the restart-recovery signal at once, with no SDP to wait for.
    await deviceSyncRepository.upsert({
      statementAccountId: toHex(ACCEPTOR_PEER_ID),
      encryptionPublicKey: toHex(PEER_ENC_PUB),
      status: 'active',
      lastUpdate: 1,
      outgoingUpdateTime: 0,
      lastOfferId: 'persisted-attempt',
    });
    const store = createInMemoryStatementStore();
    const device = makeDevice();
    const stop = await startDeviceSyncIfReady({
      device,
      userIdentity: makePairedIdentity(ACCEPTOR_PEER_ID),
      statementStore: store,
      resolveConsumerInfo: () => Promise.resolve(null),
      readIceConfig: () => Promise.resolve({}),
    });

    await vi.waitFor(() => expect(store.acceptedStatements()).toHaveLength(1));
    expect(store.acceptedStatements()[0]?.proof).toMatchObject({
      type: 'sr25519',
      value: { signer: toHex(device.statementAccountPublicKey) },
    });
    stop();
  });

  it('starts nothing without a device', async () => {
    const stop = await startDeviceSyncIfReady({
      device: null,
      userIdentity: makePairedIdentity(INITIATOR_PEER_ID),
      statementStore: createInMemoryStatementStore(),
      resolveConsumerInfo: () => Promise.resolve(null),
      readIceConfig: () => Promise.resolve({}),
    });

    expect(stop).toBeTypeOf('function');
    expect(rtcConfigs).toHaveLength(0);
    stop();
  });
});
