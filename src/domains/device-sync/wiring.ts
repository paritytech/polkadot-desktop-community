/**
 * Device-sync host wiring.
 *
 * `startDeviceSyncIfReady` is the one-shot start (feature flag + identity check
 * → orchestrator, or a no-op stop). `startDeviceSyncOnIdentity` drives it
 * reactively from the caller's `identity$`, sequencing start/stop so a new core
 * session respawns the orchestrator without an app relaunch — and
 * overlapping emissions never leave two orchestrators racing.
 */

import { toHex } from '@novasamatech/scale';
import { type StatementStoreAdapter, createExpiryAllocator, createSlotAccountProver } from '@novasamatech/statement-store';
import { AccountId } from '@polkadot-api/substrate-bindings';
import { type Subscription, EMPTY, Observable, distinctUntilChanged, switchMap } from 'rxjs';

import { FEATURE_FLAGS } from '@/shared/featureFlags';
import { type DeviceIdentity, type UserIdentity } from '@/domains/device';

import { deviceSyncGateway } from './gateway';
import { type DeviceSyncOrchestratorParams, startDeviceSyncOrchestrator } from './orchestrator';
import { setTrackedSyncPeer } from './resource';

export type DeviceSyncWiringDeps = {
  device: DeviceIdentity | null;
  userIdentity: UserIdentity | null;
  statementStore: StatementStoreAdapter;
  resolveConsumerInfo: DeviceSyncOrchestratorParams['resolveConsumerInfo'];
  readIceConfig: DeviceSyncOrchestratorParams['readIceConfig'];
  /** Aborts a superseded start before it spawns; see {@link startDeviceSyncOnIdentity}. */
  signal?: AbortSignal;
};

export async function startDeviceSyncIfReady(deps: DeviceSyncWiringDeps): Promise<VoidFunction> {
  if (!FEATURE_FLAGS.deviceSync) {
    return () => {};
  }
  if (!deps.device || !deps.userIdentity) {
    return () => {};
  }

  // The orchestrator is peer-agnostic; tell the consumer-side status surface which
  // peer (the paired wallet device) the UI should reflect.
  const peerHex = toHex(deps.userIdentity.peerDeviceStatementAccountId);
  setTrackedSyncPeer(peerHex);
  console.info('[device-sync] starting, tracked peer=%s', peerHex);

  const { device, userIdentity, statementStore } = deps;
  const prover = createSlotAccountProver(device.statementAccountSeed);
  // One per run: every post signs with the same account, so one allocator keeps their expiries increasing,
  // and a given allocator makes the submit skip the floor query.
  const allocator = createExpiryAllocator();

  const handle = await startDeviceSyncOrchestrator({
    ownDevice: {
      statementAccountId: device.statementAccountPublicKey,
      encryptionPrivateKey: device.encryptionPrivateKey,
      encryptionPublicKey: device.encryptionPublicKey,
    },
    fetchInitialPeers: () =>
      Promise.resolve([
        {
          statementAccountId: userIdentity.peerDeviceStatementAccountId,
          encryptionPublicKey: userIdentity.peerDeviceEncPubKey,
        },
      ]),
    subscribeStatementTopic: topic => deviceSyncGateway.subscribeStatementTopic(statementStore, topic),
    postStatement: (topic, data, channel) =>
      deviceSyncGateway.postStatement({ statementStore, prover, allocator, topic, data, channel }),
    resolveConsumerInfo: deps.resolveConsumerInfo,
    ownUserId: AccountId().dec(device.statementAccountPublicKey),
    readIceConfig: deps.readIceConfig,
    signal: deps.signal,
  });

  return handle.stop;
}

/** The inputs of one run: the user identity and the device identity the run signs with. */
export type DeviceSyncIdentity = { userIdentity: UserIdentity; device: DeviceIdentity };

/**
 * Starts the orchestrator for the user and device identity pair; resolves to its stop fn. `signal`
 * aborts when a newer pair supersedes this start — the start MUST honour it
 * (bail before spawning) so a superseded run never submits.
 */
export type DeviceSyncIdentityStart = (identity: DeviceSyncIdentity, signal: AbortSignal) => Promise<VoidFunction>;

/**
 * Reactive device-sync lifecycle: (re)starts the orchestrator as the user and
 * device identity pair settles, always tearing the previous run down first.
 *
 * A bare subscription to the identity stream this replaces assigned its "stop
 * previous" handle only AFTER the async start resolved (which awaits
 * `fetchInitialPeers` + staggered spawns), so an emission arriving mid-start
 * left the in-flight orchestrator running and spawned a second one. Each
 * orchestrator spawns its own signaler and peer connection per peer, so two live
 * orchestrators would run duplicate handshakes against the same peers.
 *
 * `switchMap` disposes the previous inner subscription before subscribing the
 * next; `runDeviceSync$` then aborts that start's `AbortSignal` so an in-flight
 * orchestrator stops BEFORE it spawns/submits (a torn-down Observable cannot
 * unwind an already-running async start otherwise), and still stops the handle
 * if the start had already resolved — so at most one orchestrator is ever live.
 * `distinctUntilChanged(sameIdentity)` collapses a repeat of the SAME pair, such as the
 * core reporting `Connected` again with a new auth-state object, into a single start.
 */
export function startDeviceSyncOnIdentity(params: {
  identity$: Observable<DeviceSyncIdentity | null>;
  start: DeviceSyncIdentityStart;
}): Subscription {
  return params.identity$
    .pipe(
      distinctUntilChanged(sameIdentity),
      switchMap(identity => {
        if (!identity) return EMPTY;
        return runDeviceSync$(signal => params.start(identity, signal));
      }),
    )
    .subscribe();
}

/**
 * Wraps an async start in an Observable whose teardown both aborts the start's
 * signal (so a not-yet-spawned orchestrator bails) and stops the handle if the
 * start had already resolved.
 */
function runDeviceSync$(start: (signal: AbortSignal) => Promise<VoidFunction>): Observable<never> {
  return new Observable<never>(() => {
    const controller = new AbortController();
    let stop: VoidFunction | null = null;

    start(controller.signal)
      .then(s => {
        if (controller.signal.aborted) s();
        else stop = s;
      })
      .catch((error: unknown) => {
        console.error('Failed to start device-sync orchestrator:', error);
      });

    return () => {
      controller.abort();
      stop?.();
      stop = null;
    };
  });
}

/** Equal device-sync inputs: the identifying key material the orchestrator seeds from and signs with. */
function sameIdentity(a: DeviceSyncIdentity | null, b: DeviceSyncIdentity | null): boolean {
  if (a === b) return true;
  if (!a || !b) return false;

  return (
    toHex(a.userIdentity.identitySr25519PublicKey) === toHex(b.userIdentity.identitySr25519PublicKey) &&
    toHex(a.userIdentity.peerDeviceStatementAccountId) === toHex(b.userIdentity.peerDeviceStatementAccountId) &&
    toHex(a.userIdentity.peerDeviceEncPubKey) === toHex(b.userIdentity.peerDeviceEncPubKey) &&
    toHex(a.device.statementAccountPublicKey) === toHex(b.device.statementAccountPublicKey)
  );
}
