import { fromHex } from 'polkadot-api/utils';
import { type Observable, type Subscription, catchError, distinctUntilChanged, from, map, of, switchMap } from 'rxjs';

import { type IceConfigParams } from '@/shared/peer-channel';
import { statementStoreAdapter } from '@/domains/application';
import { type DeviceIdentity, type UserIdentity } from '@/domains/device';
import { type DeviceSyncWiringDeps, startDeviceSyncIfReady, startDeviceSyncOnIdentity } from '@/domains/device-sync';
import { consumerIdentityUseCase } from '@/domains/network';
import { truapiRuntime, turnServerUseCase } from '@/aggregates/truapi-runtime';

import { sessionIdentityUseCase } from './sessionIdentityUseCase';

// `startDeviceSyncOnIdentity` hands `start` only the `UserIdentity`, so the device identity travels beside it.
const sessionDevices = new WeakMap<UserIdentity, DeviceIdentity>();

async function loadSessionIdentity(): Promise<UserIdentity | null> {
  const [userIdentity, device] = await Promise.all([
    sessionIdentityUseCase.loadUserIdentity(),
    sessionIdentityUseCase.loadDeviceIdentity(),
  ]);
  // `startDeviceSyncOnIdentity` collapses a repeated user identity, so emitting it before the device keys exist
  // would leave a later, complete report starting nothing.
  if (!userIdentity || !device) return null;

  sessionDevices.set(userIdentity, device);

  return userIdentity;
}

function sessionIdentity$(): Observable<UserIdentity | null> {
  return truapiRuntime.value$.pipe(
    map(({ authState }) => authState),
    distinctUntilChanged(),
    switchMap(authState => {
      if (authState?.tag !== 'Connected') return of(null);

      return from(loadSessionIdentity()).pipe(
        catchError((error: unknown) => {
          console.warn('[device-sync] session identity unavailable', error);

          return of(null);
        }),
      );
    }),
  );
}

async function resolveConsumerInfo(accountId: string): ReturnType<DeviceSyncWiringDeps['resolveConsumerInfo']> {
  const identity = await consumerIdentityUseCase.getIdentity(accountId);
  if (!identity?.identifierKey) return null;

  const username = identity.fullUsername ?? identity.liteUsername;
  if (!username) return null;

  return { chatKey: fromHex(identity.identifierKey), username };
}

async function readIceConfig(): Promise<IceConfigParams> {
  const turnServer = await turnServerUseCase.readTurnServer();

  return turnServer ? { turnServer } : {};
}

/**
 * Runs device sync for the TrUAPI core session. Called once, from the app bootstrap.
 *
 * A session that reaches `Connected` with both the user and the device identity starts a run; a session that leaves
 * `Connected` stops it.
 */
function watchSession(startRun: (deps: DeviceSyncWiringDeps) => Promise<VoidFunction> = startDeviceSyncIfReady): Subscription {
  return startDeviceSyncOnIdentity({
    identity$: sessionIdentity$(),
    start: (userIdentity, signal) => {
      const device = sessionDevices.get(userIdentity);
      if (signal.aborted || !device) return Promise.resolve(() => {});

      return startRun({
        device,
        userIdentity,
        statementStore: statementStoreAdapter,
        resolveConsumerInfo,
        readIceConfig,
        signal,
      });
    },
  });
}

export const deviceSyncUseCase = {
  watchSession,
};
