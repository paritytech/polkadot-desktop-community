import { type BundledStack } from '@parity/truapi-host';
import { type ChainLifecycle } from '@parity/truapi-provider';
import { type JsonRpcProvider } from '@polkadot-api/json-rpc-provider';

import { isDev } from '@/shared/env';
import { appActive$ } from '@/shared/utils';
import { type GenesisHash } from '../chain/types';
import { connectionRepository } from '../connection/repository';
import { connectionService } from '../connection/service';

import {
  type ConnectionStatus,
  type LightClientLifecycleListener,
  type LightClientWorkerEvent,
  type LightClientWorkerRequest,
} from './types';

// Overrides the console verbosity of the embedded provider and smoldot. A
// release build is silent by default, which leaves a light-client problem in the
// field with nothing to look at; setting this key and reloading makes it talk
// without shipping a new build.
const LOG_LEVEL_OVERRIDE_KEY = 'polkadot:light-client-log';

// Long enough that a full round trip per chain is not a recurring cost, short enough
// that an ordinary session stores something before it ends.
const DATABASE_SAVE_INTERVAL_MS = 5 * 60 * 1000;

let saveLoop: ReturnType<typeof setInterval> | null = null;

// What the client uses of a `Worker`, so a spec can hand it a fake.
type LightClientWorker = {
  postMessage(request: LightClientWorkerRequest): void;
  addEventListener(type: 'message', listener: (event: MessageEvent<LightClientWorkerEvent>) => void): void;
  addEventListener(type: 'error' | 'messageerror', listener: (event: Event) => void): void;
  terminate(): void;
};

type LightClientInitRequest = Extract<LightClientWorkerRequest, { type: 'init' }>;

type LightClientConnectionEvents = {
  onOpened: VoidFunction;
  onResponse: (raw: string) => void;
  onEnded: VoidFunction;
  onFailed: (message: string) => void;
};

type LightClientConnection = {
  send(raw: string): void;
  close(): void;
};

type LightClientClient = {
  genesisHashes: ReadonlySet<string>;
  connect(genesisHash: GenesisHash, events: LightClientConnectionEvents): LightClientConnection;
  save(): void;
};

type LightClientStarter = {
  setStack(stack: BundledStack): void;
  getClient(): Promise<LightClientClient>;
  hasSupport(chainId: GenesisHash): boolean;
};

type LifecycleReplay = {
  report: LightClientLifecycleListener;
  subscribe(listener: LightClientLifecycleListener): VoidFunction;
};

// `error` | `warn` | `info` | `debug` | `trace`; anything else disables output.
function providerLogLevel(): string {
  try {
    const override = sessionStorage.getItem(LOG_LEVEL_OVERRIDE_KEY);
    if (override) return override;
  } catch {
    // No sessionStorage (or blocked) — fall through to the build default.
  }

  return isDev() ? 'info' : 'off';
}

export function connectLightClientWorker(
  worker: LightClientWorker,
  init: LightClientInitRequest,
  onLifecycle: LightClientLifecycleListener,
): Promise<LightClientClient> {
  const connections = new Map<number, LightClientConnectionEvents>();
  let nextId = 0;
  let ready = false;

  function take(id: number): LightClientConnectionEvents | undefined {
    const events = connections.get(id);
    connections.delete(id);

    return events;
  }

  function createClient(genesisHashes: ReadonlySet<string>): LightClientClient {
    return {
      genesisHashes,
      connect(genesisHash, events) {
        const id = nextId++;
        connections.set(id, events);
        worker.postMessage({ type: 'connect', id, genesisHash });

        return {
          send(raw) {
            worker.postMessage({ type: 'send', id, raw });
          },
          close() {
            connections.delete(id);
            worker.postMessage({ type: 'close', id });
          },
        };
      },
      save() {
        worker.postMessage({ type: 'save' });
      },
    };
  }

  return new Promise((resolve, reject) => {
    function fail(reason: string, cause?: unknown): void {
      worker.terminate();
      reject(new Error(`[network] the light-client worker failed to start: ${reason}`, { cause }));
    }

    // Before `ready` a broken worker rejects the start: a lost `ready` would otherwise hang boot.
    function onBroken(reason: string, event: Event): void {
      if (ready) {
        console.error(`[network] the light-client worker reported ${reason}`, event);
      } else {
        fail(reason, event);
      }
    }

    worker.addEventListener('message', ({ data: event }) => {
      switch (event.type) {
        case 'ready':
          ready = true;
          resolve(createClient(new Set(event.genesisHashes)));
          break;
        case 'initFailed':
          fail(event.message);
          break;
        case 'opened':
          connections.get(event.id)?.onOpened();
          break;
        case 'response':
          connections.get(event.id)?.onResponse(event.raw);
          break;
        case 'ended':
          take(event.id)?.onEnded();
          break;
        case 'failed':
          take(event.id)?.onFailed(event.message);
          break;
        case 'lifecycle':
          onLifecycle(event.genesisHash, event.lifecycle);
          break;
        // A worker's console does not reach the app's log file, so the worker sends its lines here.
        case 'log':
          // eslint-disable-next-line no-console -- the rule cannot read a computed method; `level` is debug, info, warn or error, all allowed
          console[event.level](...event.values);
          break;
        default:
          event satisfies never;
      }
    });
    worker.addEventListener('error', event => onBroken('an error', event));
    worker.addEventListener('messageerror', event => onBroken('a message it could not deserialize', event));

    worker.postMessage(init);
  });
}

// The latest state of every chain the light client watches, replayed on subscribe.
// `null` tells the listeners the chain has no light-client state any more.
export function createLifecycleReplay(): LifecycleReplay {
  const latest = new Map<GenesisHash, ChainLifecycle>();
  const listeners = new Set<LightClientLifecycleListener>();

  // A listener that throws must not keep the other listeners from hearing.
  function tell(listener: LightClientLifecycleListener, genesisHash: GenesisHash, lifecycle: ChainLifecycle | null): void {
    try {
      listener(genesisHash, lifecycle);
    } catch (error) {
      console.error('[network] a light-client lifecycle listener threw', error);
    }
  }

  return {
    report(genesisHash, lifecycle) {
      if (lifecycle) {
        latest.set(genesisHash, lifecycle);
      } else {
        latest.delete(genesisHash);
      }

      for (const listener of listeners) {
        tell(listener, genesisHash, lifecycle);
      }
    },
    subscribe(listener) {
      listeners.add(listener);
      for (const [genesisHash, lifecycle] of latest) {
        tell(listener, genesisHash, lifecycle);
      }

      return () => {
        listeners.delete(listener);
      };
    },
  };
}

const lifecycleReplay = createLifecycleReplay();

function loadLightClientWorker(): Promise<LightClientWorker> {
  return import('./worker?worker').then(({ default: WorkerConstructor }) => new WorkerConstructor());
}

export function createLightClientStarter(
  loadWorker: () => Promise<LightClientWorker> = loadLightClientWorker,
  onLifecycle: LightClientLifecycleListener = lifecycleReplay.report,
): LightClientStarter {
  let stack: BundledStack | null = null;
  let starting: Promise<LightClientClient> | null = null;

  // Genesis hashes the stack's descriptor lists a light spec for, lowercased. Empty
  // until the worker is ready, so a start that fails leaves every chain on RPC.
  let supportedGenesisHashes: ReadonlySet<string> = new Set();

  function start(): Promise<LightClientClient> {
    if (!stack) {
      return Promise.reject(new Error('[network] light client has no stack — initLightClient was not called'));
    }

    const init: LightClientInitRequest = {
      type: 'init',
      pointer: stack.pointer,
      descriptor: stack.descriptor,
      logLevel: providerLogLevel(),
    };

    return loadWorker()
      .then(worker => connectLightClientWorker(worker, init, onLifecycle))
      .then(client => {
        supportedGenesisHashes = client.genesisHashes;

        return client;
      });
  }

  return {
    setStack(next) {
      stack = next;
    },
    getClient() {
      starting ??= start().catch((error: unknown) => {
        // Drop the cached promise so a later attempt retries instead of handing the
        // same dead rejection to every caller forever.
        starting = null;
        throw error;
      });

      return starting;
    },
    hasSupport(chainId) {
      return supportedGenesisHashes.has(chainId.toLowerCase());
    },
  };
}

const starter = createLightClientStarter();

/** Build the light client, whatever the current mode. Memoized; failure is not fatal. */
export async function ensureLightClient(): Promise<void> {
  await starter.getClient();
}

/**
 * Boot path. Records the stack the light client runs, then builds it — skipped on
 * `rpc`, where availability is never consulted until a mode switch asks for it.
 */
export async function initLightClient(bundledStack: BundledStack): Promise<void> {
  starter.setStack(bundledStack);

  if (!connectionService.mayUseLightClient(connectionRepository.getSettings())) return;

  await starter.getClient();
  startDatabaseSaveLoop();
}

/**
 * Snapshot each connected light client's finalized state on an interval.
 *
 * Periodic rather than on unload: a snapshot is a full round trip against the light
 * client, and neither `pagehide` nor a hidden tab is guaranteed to stay scheduled long
 * enough to finish one — which is why the provider's own docs say to drive it while
 * the page is alive.
 *
 * Idempotent. Returns a teardown for both handles it retains — the interval and the
 * visibility subscription — matching `initChainConnectionLifecycle`. The boot path
 * discards it, because on this path the loop lives as long as the app does; the
 * teardown exists so a caller that does not own the app's lifetime can stop it.
 */
export function startDatabaseSaveLoop(getClient: () => Promise<LightClientClient> = () => starter.getClient()): VoidFunction {
  if (saveLoop) return () => {};

  // `appActive$` replays its latest value on subscribe, so this is current from the
  // first tick. A hidden app is not doing chain work worth snapshotting.
  let active = true;
  const activeSubscription = appActive$.subscribe(value => {
    active = value;
  });

  const interval = setInterval(() => {
    if (!active) return;

    void getClient().then(
      client => client.save(),
      (error: unknown) => console.warn('[network] could not reach the light client to store its state', error),
    );
  }, DATABASE_SAVE_INTERVAL_MS);
  saveLoop = interval;

  return () => {
    clearInterval(interval);
    activeSubscription.unsubscribe();
    saveLoop = null;
  };
}

/** Whether the stack's descriptor lists a light spec for the chain. `false` until the light client is built. */
export function hasLightClientSupport(chainId: GenesisHash): boolean {
  return starter.hasSupport(chainId);
}

/**
 * Listen to what the light client is doing on each chain the app holds a light-client
 * connection to. The latest state of every watched chain is replayed on subscribe;
 * `null` means the chain has no light-client state any more.
 */
export function watchLightClientLifecycles(listener: LightClientLifecycleListener): VoidFunction {
  return lifecycleReplay.subscribe(listener);
}

type LightClientProviderDeps = {
  getClient: () => Promise<LightClientClient>;
};

/**
 * A `JsonRpcProvider` backed by truapi-provider's embedded smoldot, one shared
 * instance across every chain. Status is reported around `connect` rather than
 * pinned to `connected` up front: a cold start spends its time there, and
 * claiming `connected` through it leaves the UI unable to tell a warming light
 * client from a healthy one — which is what the "switch to RPC" prompt keys off.
 */
export function createLightClientProvider(
  chainId: GenesisHash,
  onStatusChanged: (status: ConnectionStatus) => void,
  onHalt: (error?: unknown) => void,
  deps: LightClientProviderDeps = { getClient: () => starter.getClient() },
): JsonRpcProvider {
  return onMessage => {
    let connection: LightClientConnection | null = null;
    let closed = false;
    const queued: string[] = [];

    function close(): void {
      closed = true;
      connection?.close();
      connection = null;
    }

    onStatusChanged('connecting');

    void deps.getClient().then(
      client => {
        if (closed) return;

        connection = client.connect(chainId, {
          onOpened() {
            if (closed) return;

            try {
              onStatusChanged('connected');
            } catch (error) {
              console.error(`[network] light client failed for ${chainId}`, error);
              close();
              onStatusChanged('disconnected');
              onHalt(error);
            }
          },
          // A frame that cannot be delivered ends the lane, so the pool rebuilds it
          // instead of the lane carrying on with a response missing.
          onResponse(raw) {
            if (closed) return;

            try {
              onMessage(JSON.parse(raw));
            } catch (error) {
              console.error(`[network] light client failed for ${chainId}`, error);
              close();
              onStatusChanged('disconnected');
              onHalt(error);
            }
          },
          // The connection ended; the halt hands the retry to the pool, which
          // rebuilds the lane on its backoff.
          onEnded() {
            if (closed) return;

            onStatusChanged('disconnected');
            onHalt();
          },
          // A refused connect (such as one past the 32-connection cap) lands here. Without the
          // halt the lane would stay dead for good; `disconnect` closing the connection must not halt.
          // The worker has logged the failure.
          onFailed(message) {
            if (closed) return;

            onStatusChanged('disconnected');
            onHalt(new Error(message));
          },
        });

        for (const raw of queued) {
          connection.send(raw);
        }
        queued.length = 0;
      },
      (error: unknown) => {
        console.error(`[network] light client failed for ${chainId}`, error);
        onStatusChanged('disconnected');
        if (!closed) onHalt(error);
      },
    );

    return {
      send(message) {
        if (closed) return;

        const raw = JSON.stringify(message);
        if (connection) {
          connection.send(raw);
        } else {
          queued.push(raw);
        }
      },
      disconnect() {
        close();
      },
    };
  };
}
