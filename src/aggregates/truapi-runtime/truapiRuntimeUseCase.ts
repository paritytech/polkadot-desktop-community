import { asProductId } from '@parity/truapi';
import {
  type AuthState,
  type ExecutableKind,
  type RequiredHostCallbacks,
  type TrUApiProductProvider,
  encodeCoreStorageKey,
} from '@parity/truapi-host';
import { fromHex } from 'polkadot-api/utils';
import * as v from 'valibot';

import { promiseWithResolvers } from '@/shared/utils';
import { HOST_AUTH_PRODUCT_ID, sessionUseCase } from '@/domains/application';
import { accountId } from '@/domains/network';
import { coreStorageUseCase } from '@/domains/product';

import { markLoggingOut, setAuthState, truapiRuntime } from './state/runtime';
import { type CreateRuntime, type TruapiHostConfig, type TruapiHostRuntime, type WorkerClaim } from './types';

// Guarding on the in-flight promise rather than the resolved runtime: two callers
// arriving in the same tick would both see `runtime === null` and boot two cores,
// which means two core sessions and duplicate ghost sessions on the bulletin chain.
let starting: Promise<TruapiHostRuntime> | null = null;
let authResolved: ReturnType<typeof promiseWithResolvers<AuthState>> | null = null;
// Created only when someone actually waits, so a start failure never rejects a
// promise nobody is holding.
let runtimeReady: ReturnType<typeof promiseWithResolvers<TruapiHostRuntime>> | null = null;
let activatedRuntime: TruapiHostRuntime | null = null;
let sessionActivated: ReturnType<typeof promiseWithResolvers<TruapiHostRuntime>> | null = null;
// One reused provider for host-initiated auth: each provider is a fresh core
// session, so a new one per attempt would strand the previous pairing.
let hostAuthProvider: Promise<TrUApiProductProvider> | null = null;

async function defaultCreate(callbacks: RequiredHostCallbacks, config: TruapiHostConfig): Promise<TruapiHostRuntime> {
  const [{ createWebWorkerPairingHostRuntime }, { default: HostWorker }] = await Promise.all([
    import('@parity/truapi-host/web'),
    import('@parity/truapi-host/worker-runtime?worker'),
  ]);

  return createWebWorkerPairingHostRuntime(new HostWorker(), callbacks, { hostConfig: config });
}

/** Whether the core's stored session exists. `unknown` when storage cannot say, which never counts as gone. */
async function readStoredSession(): Promise<'stored' | 'missing' | 'unknown'> {
  try {
    const session = await coreStorageUseCase.readSlot(encodeCoreStorageKey({ tag: 'AuthSession' }));

    return session ? 'stored' : 'missing';
  } catch (error) {
    console.warn('[truapi] could not read whether a session is stored', error);

    return 'unknown';
  }
}

/** Runs the full user logout, once per page: it ends in a renderer reload. */
function endUserSession(reason: string): void {
  if (truapiRuntime.get().loggingOut) return;

  // Raise the splash before the async teardown runs, so the authenticated shell never repaints signed-out. At boot the
  // core has reported `Disconnected` before this runs, so onboarding can show for a moment first.
  markLoggingOut();
  console.info(`[sso] ${reason} — running full user logout`);
  void sessionUseCase.performUserLogout();
}

/**
 * Boot the core. Idempotent — concurrent and repeated calls share one runtime.
 *
 * MUST NOT be called at module-import time: the stack comes from the active
 * environment, which resolves asynchronously.
 */
async function start(
  callbacks: RequiredHostCallbacks,
  config: TruapiHostConfig,
  options?: { create?: CreateRuntime },
): Promise<void> {
  if (starting) {
    await starting;

    return;
  }

  const create = options?.create ?? defaultCreate;
  authResolved ??= promiseWithResolvers<AuthState>();

  // Read before the core exists: it starts to restore the session as soon as it is created, and drops an expired one.
  const storedAtBoot = readStoredSession();
  starting = storedAtBoot.then(() => create(callbacks, config));

  try {
    const runtime = await starting;
    truapiRuntime.set(prev => ({ ...prev, runtime }));
    runtimeReady?.resolve(runtime);
    runtimeReady = null;

    // Restore a persisted session at boot. The core's `activateStoredSession` resolves once product frames may use it,
    // and `whenSessionActivated` holds every product wire back until then.
    // Awaited before the checks below, so that a restored session has reported its state by the time they read it.
    //
    // Best-effort by design. It rejects on a disposed or faulted runtime, and a boot
    // that cannot restore a session is a signed-out boot, not a broken one — falling
    // through to `Disconnected` sends the user to onboarding instead of stranding
    // every route loader on a promise that never settles.
    await runtime.activateStoredSession().catch((error: unknown) => {
      console.warn('[truapi] no stored session was activated; treating this boot as signed out', error);
    });

    // A session that ends here never reaches `Connected`, so `watchSessionTeardown` does not see it end. The core sets
    // this limit: a pairing expires after 30 days, also while the app is closed.
    if (
      truapiRuntime.get().authState?.tag !== 'Connected' &&
      (await storedAtBoot) === 'stored' &&
      (await readStoredSession()) === 'missing'
    ) {
      endUserSession('the stored core session ended at boot');
    }

    // The core reports `Disconnected` for a boot with nothing to restore, before activation settles. This covers a core
    // that reported nothing, so that no route loader waits on `whenAuthResolved` for good.
    if (truapiRuntime.get().authState === null) {
      publishAuthState({ tag: 'Disconnected' });
    }

    activatedRuntime = runtime;
    sessionActivated?.resolve(runtime);
    sessionActivated = null;
  } catch (error) {
    starting = null;
    runtimeReady?.reject(error);
    runtimeReady = null;
    sessionActivated?.reject(error);
    sessionActivated = null;
    throw error;
  }
}

/**
 * Resolves once the core is booted; rejects if the boot fails.
 *
 * A product surface mounts on its own schedule and `start` waits for the active
 * environment, so callers routinely arrive first. Waiting here is what makes the
 * order irrelevant — reading the runtime directly turns "not yet" into an error.
 */
function whenRuntimeReady(): Promise<TruapiHostRuntime> {
  const current = truapiRuntime.get().runtime;
  if (current) return Promise.resolve(current);

  runtimeReady ??= promiseWithResolvers<TruapiHostRuntime>();

  return runtimeReady.promise;
}

/**
 * Resolves once the core has finished restoring the stored session (or found none).
 *
 * The core's `activateStoredSession` "resolves once product frames may use it". A
 * product wire opened while the runtime exists but activation is still running reaches
 * a core with no session, and every session-bound call it makes fails `No active
 * session` — for a user who is signed in.
 */
function whenSessionActivated(): Promise<TruapiHostRuntime> {
  if (activatedRuntime) return Promise.resolve(activatedRuntime);

  sessionActivated ??= promiseWithResolvers<TruapiHostRuntime>();

  return sessionActivated.promise;
}

/** Open a wire to one product, once the core is up and its stored session is restored. */
async function createProvider({
  productId,
  executionKind,
}: {
  productId: string;
  executionKind?: ExecutableKind;
}): Promise<TrUApiProductProvider> {
  const runtime = await whenSessionActivated();
  return runtime.createProvider({ productId: asProductId(productId), executionKind });
}

/**
 * Declare that something on screen needs a product's worker running.
 *
 * Deferred like `createProvider`: a surface mounts on its own schedule and the core
 * boots asynchronously, so an early caller waits rather than failing. Release every claim.
 */
async function claimWorker(productId: string): Promise<WorkerClaim> {
  const runtime = await whenRuntimeReady();

  return runtime.claimWorker(asProductId(productId));
}

/** Forget one product in the core, once its stored session is restored. */
async function clearProductState(productId: string): Promise<void> {
  const runtime = await whenSessionActivated();
  await runtime.clearProductState(asProductId(productId));
}

/**
 * The account id a core auth state identifies, or `null` when it is not connected.
 *
 * `identityAccountId` is the wallet identity the app keys per-user data by. It is
 * optional on the core's session info, and `publicKey` is a different key — falling
 * back changes every derived key, so the substitution is logged rather than silent.
 */
function toUserId(authState: Nullable<AuthState>) {
  if (authState?.tag !== 'Connected') return null;

  const { identityAccountId, publicKey } = authState.value;
  if (!identityAccountId) {
    console.warn('[truapi] session has no identityAccountId; keying user data by publicKey instead');
  }

  return v.parse(accountId, identityAccountId ?? publicKey);
}

/** Record a core auth transition and release anyone waiting on the first one. */
function publishAuthState(state: AuthState): void {
  console.debug('[truapi] auth state', state.tag);
  setAuthState(state);
  authResolved?.resolve(state);
}

/**
 * Resolves once the core has reported auth at least once.
 *
 * For non-React callers that must not guess — route loaders in particular, which
 * cannot call hooks and would otherwise read `Disconnected` before the worker has
 * answered, sending a paired user through onboarding on every cold start.
 */
function whenAuthResolved(): Promise<AuthState> {
  const current = truapiRuntime.get().authState;
  if (current) return Promise.resolve(current);

  authResolved ??= promiseWithResolvers<AuthState>();

  return authResolved.promise;
}

/**
 * Run the full user logout when a session that was established goes away. One that ended
 * before this boot never gets that far; `start` handles it.
 *
 * Every way out of an authenticated session ends in the core reporting
 * `Disconnected` — the Log Out button, a network switch, or the wallet dropping
 * the pairing from its side.
 *
 * The `sawConnected` latch is load-bearing: `authState` is `null` before the core's
 * first emission and `Disconnected` for a user who has never paired, so without it
 * every cold start would wipe the profile. A second emission before the logout's
 * reload starts no concurrent teardown, because the `loggingOut` flag stops it. A write
 * made from a subscriber is queued, so this holds only while no earlier subscriber queues
 * a write to this state ahead of the flag's in the same emission.
 */
function watchSessionTeardown(): void {
  let sawConnected = truapiRuntime.get().authState?.tag === 'Connected';

  truapiRuntime.value$.subscribe(({ authState }) => {
    if (authState?.tag === 'Connected') {
      sawConnected = true;

      return;
    }

    if (authState?.tag !== 'Disconnected' || !sawConnected) return;

    endUserSession('core session disconnected while authenticated');
  });
}

async function openHostAuthProvider(): Promise<TrUApiProductProvider> {
  const runtime = await whenSessionActivated();
  const productId = await runtime.parseProductId(HOST_AUTH_PRODUCT_ID);

  return runtime.createProvider({ productId, executionKind: 'App' });
}

/**
 * The host's own provider, created once and reused for every auth interaction. A failed
 * attempt is forgotten, so the next one can succeed.
 */
function getHostAuthProvider(): Promise<TrUApiProductProvider> {
  if (hostAuthProvider) return hostAuthProvider;

  const attempt: Promise<TrUApiProductProvider> = openHostAuthProvider().catch((error: unknown) => {
    // `dispose` may have dropped this attempt, and another one taken its place.
    if (hostAuthProvider === attempt) hostAuthProvider = null;
    throw error;
  });
  hostAuthProvider = attempt;

  return attempt;
}

/**
 * The active session's X25519 chat identity secret, or `undefined` when no session
 * is connected.
 *
 * Deliberately absent from `SessionUiInfo`: that projection rides every `AuthState`
 * broadcast, so the core keeps the secret behind an explicit read instead. Only the
 * P2P chat channel needs it.
 */
async function getChatIdentityKey(): Promise<string | undefined> {
  const provider = await getHostAuthProvider();

  return provider.getSessionChatIdentityKey();
}

/**
 * This device's secrets for the active session, or `undefined` before pairing.
 *
 * The keys the paired wallet registered for this host: `statementKey` (canonical
 * schnorrkel `SecretKey::to_bytes`, 64 bytes) signs the statements its allowance covers, and
 * `encryptionKey` (X25519) decrypts what contacts address to this device. Both rotate per login.
 */
async function getDeviceKeys(): Promise<{ statementKey: Uint8Array; encryptionKey: Uint8Array } | undefined> {
  const provider = await getHostAuthProvider();
  const [statementKey, encryptionKey] = await Promise.all([provider.getDeviceStatementKey(), provider.getDeviceEncryptionKey()]);
  if (!statementKey || !encryptionKey) return undefined;

  return { statementKey, encryptionKey: fromHex(encryptionKey) };
}

/**
 * Start a pairing. The deeplink to present arrives separately as
 * `AuthState.Pairing`, not as this call's result.
 */
async function requestLogin(reason?: string): Promise<string> {
  return sessionUseCase.requestCoreLogin(await getHostAuthProvider(), reason);
}

function disconnectSession(): Promise<void> {
  return truapiRuntime.get().runtime?.disconnectSession() ?? Promise.resolve();
}

function dispose(): void {
  truapiRuntime.get().runtime?.dispose();
  truapiRuntime.set({ runtime: null, authState: null, loggingOut: false });
  starting = null;
  authResolved = null;
  runtimeReady = null;
  activatedRuntime = null;
  sessionActivated = null;
  hostAuthProvider = null;
}

export const truapiRuntimeUseCase = {
  start,
  toUserId,
  getChatIdentityKey,
  getDeviceKeys,
  watchSessionTeardown,
  requestLogin,
  createProvider,
  claimWorker,
  clearProductState,
  publishAuthState,
  whenAuthResolved,
  whenRuntimeReady,
  disconnectSession,
  dispose,
};
