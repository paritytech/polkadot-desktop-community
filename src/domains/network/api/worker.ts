import init, {
  type ChainProviderHandle,
  type Connection,
  type LifecycleWatch,
  ChainProviderBuilder,
  setLogLevel,
} from '@parity/truapi-provider';
import wasmUrl from '@parity/truapi-provider/truapi_provider_bg.wasm?url';

import { type GenesisHash } from '../chain/types';

import { lightClientGateway } from './gateway';
import { lightClientRepository } from './repository';
import { type LightClientLifecycleListener, type LightClientWorkerEvent, type LightClientWorkerRequest } from './types';

type InitRequest = Extract<LightClientWorkerRequest, { type: 'init' }>;

type ChainLifecycleWatch = Pick<LifecycleWatch, 'next' | 'close'>;

type LifecycleWatches = {
  open(genesisHash: GenesisHash, watchLifecycle: () => ChainLifecycleWatch): void;
  close(genesisHash: GenesisHash): void;
};

type LightClientConnection = Pick<Connection, 'send' | 'nextResponse' | 'close'>;

// What the host uses of the light client, so a spec can hand it a fake.
type LightClientHandle = {
  loadDatabase(genesisHash: string): Promise<boolean>;
  saveDatabase(genesisHash: string): Promise<boolean>;
  connect(genesisHash: string): Promise<LightClientConnection>;
  lifecycle(genesisHash: string): ChainLifecycleWatch;
};

type BuiltLightClient = {
  handle: LightClientHandle;
  genesisHashes: string[];
  loadLightSpecs: () => Promise<void>;
};

type LogEvent = Extract<LightClientWorkerEvent, { type: 'log' }>;

type LightClientConsole = Pick<Console, LogEvent['level']>;

type LightClientHostDeps = {
  build: (request: InitRequest) => Promise<BuiltLightClient>;
  console: LightClientConsole;
};

const UNSERIALISABLE_LOG_VALUE = '[unserialisable value]';

const LOG_LEVELS: LogEvent['level'][] = ['debug', 'info', 'warn', 'error'];

// What the host uses of a dedicated worker's global scope. `self` satisfies it under `lib: dom`.
type LightClientWorkerScope = {
  postMessage(event: LightClientWorkerEvent): void;
  addEventListener(type: 'message', listener: (event: MessageEvent<LightClientWorkerRequest>) => void): void;
};

// Held on an object so control-flow analysis does not narrow the flags across the
// `connect` await — a `close` can flip them at any point.
type ConnectionRecord = {
  genesisHash: GenesisHash;
  queued: string[];
  connection: LightClientConnection | null;
  closed: boolean;
  watching: boolean;
};

// Concurrent calls share one fetch, and a spec that failed to arrive or was refused
// is fetched again on the next call. Never rejects: callers await it on the connect
// path, where a missing spec surfaces as the provider's own `connect` rejection.
export function createLightSpecLoader(
  locations: readonly { genesisHash: string; url: string }[],
  handle: Pick<ChainProviderHandle, 'addLightSpec'>,
  fetchLightSpec: (url: string) => Promise<Uint8Array> = lightClientGateway.fetchLightSpec,
): () => Promise<void> {
  const added = new Set<string>();
  let inFlight: Promise<void> | null = null;

  async function addSpec(genesisHash: string, url: string): Promise<void> {
    try {
      const bytes = await fetchLightSpec(url);
      handle.addLightSpec(genesisHash, bytes);
      added.add(genesisHash);
    } catch (error) {
      console.warn(`[network] could not add the light spec of ${genesisHash} from ${url}`, error);
    }
  }

  async function loadMissing(): Promise<void> {
    const missing = locations.filter(({ genesisHash }) => !added.has(genesisHash));
    await Promise.all(missing.map(({ genesisHash, url }) => addSpec(genesisHash, url)));
  }

  return function ensure(): Promise<void> {
    inFlight ??= loadMissing().finally(() => {
      inFlight = null;
    });

    return inFlight;
  };
}

// One running watch per chain while any connection to it is open. `null` tells
// `report` the chain has no light-client state any more: its connections all closed,
// or its watch ended or failed.
export function createLifecycleWatches(report: LightClientLifecycleListener): LifecycleWatches {
  const openConnections = new Map<GenesisHash, number>();
  const running = new Map<GenesisHash, ChainLifecycleWatch>();

  function end(genesisHash: GenesisHash, watch: ChainLifecycleWatch): void {
    const current = running.get(genesisHash);
    // A watch opened after this one was closed owns the chain's state now.
    if (current && current !== watch) return;

    running.delete(genesisHash);
    report(genesisHash, null);
  }

  async function follow(genesisHash: GenesisHash, watch: ChainLifecycleWatch): Promise<void> {
    try {
      for (;;) {
        const lifecycle = await watch.next();
        if (lifecycle === undefined || running.get(genesisHash) !== watch) break;

        report(genesisHash, lifecycle);
      }
    } catch (error) {
      console.warn(`[network] the light-client lifecycle watch of ${genesisHash} failed`, error);
    }

    end(genesisHash, watch);
  }

  function start(genesisHash: GenesisHash, watchLifecycle: () => ChainLifecycleWatch): void {
    let watch: ChainLifecycleWatch;
    try {
      watch = watchLifecycle();
    } catch (error) {
      console.warn(`[network] could not watch the light-client lifecycle of ${genesisHash}`, error);
      report(genesisHash, null);
      return;
    }

    running.set(genesisHash, watch);
    void follow(genesisHash, watch);
  }

  return {
    open(genesisHash: GenesisHash, watchLifecycle: () => ChainLifecycleWatch): void {
      openConnections.set(genesisHash, (openConnections.get(genesisHash) ?? 0) + 1);

      if (!running.has(genesisHash)) start(genesisHash, watchLifecycle);
    },
    close(genesisHash: GenesisHash): void {
      const count = openConnections.get(genesisHash);
      if (count === undefined) return;

      if (count > 1) {
        openConnections.set(genesisHash, count - 1);
        return;
      }

      openConnections.delete(genesisHash);
      const watch = running.get(genesisHash);
      // Forgotten before it ends, so an `open` in the meantime starts a fresh watch.
      running.delete(genesisHash);
      watch?.close();
    },
  };
}

async function buildLightClient(request: InitRequest): Promise<BuiltLightClient> {
  await init({ module_or_path: wasmUrl });
  setLogLevel(request.logLevel);

  const builder = new ChainProviderBuilder();
  builder.setStack(request.pointer, request.descriptor);

  // Peers only over `wss://`: a plain `ws://` socket is readable and forgeable on the wire, and one to localhost lets
  // whatever listens on this machine pose as a chain peer. dot.li blocks plain `ws://` the same way.
  builder.setConnectionTypes({ localhost: false, unsecure: false });

  // Without a store every chain syncs from its chain-spec checkpoint on every run.
  // The provider reads at most once per chain, on that chain's first add. Two stacks
  // can share a genesis hash, so the store is keyed on the provider's `stack`
  // argument too.
  builder.setStorage(lightClientRepository);

  const locations = builder.lightSpecs().map(({ genesisHash, url }) => ({ genesisHash, url }));
  const handle = builder.build();

  const loadLightSpecs = createLightSpecLoader(locations, handle);
  void loadLightSpecs();

  return { handle, genesisHashes: locations.map(({ genesisHash }) => genesisHash.toLowerCase()), loadLightSpecs };
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

// A logged value need not be cloneable (an `Error` from smoldot may not be), so every
// value crosses to the main thread as a string.
function serializeLogValue(value: unknown): string {
  if (typeof value === 'string') return value;
  try {
    if (value instanceof Error) return value.stack ?? `${value.name}: ${value.message}`;

    return JSON.stringify(value) ?? String(value);
  } catch {
    try {
      return String(value);
    } catch {
      return UNSERIALISABLE_LOG_VALUE;
    }
  }
}

// A worker's console does not reach the app's log file, which only the main thread's
// console feeds. Each line goes to the main thread instead, which logs it there; it is
// not also printed here, since the main thread's line already shows in DevTools.
function sendConsoleToMainThread(target: LightClientConsole, scope: LightClientWorkerScope): void {
  for (const level of LOG_LEVELS) {
    target[level] = (...values: unknown[]) => {
      scope.postMessage({ type: 'log', level, values: values.map(serializeLogValue) });
    };
  }
}

export function createLightClientHost(
  scope: LightClientWorkerScope,
  deps: LightClientHostDeps = { build: buildLightClient, console },
): void {
  // First, so the provider's and smoldot's lines, which read `console` when they log, are carried too.
  sendConsoleToMainThread(deps.console, scope);

  let built: Promise<BuiltLightClient> | null = null;
  const connections = new Map<number, ConnectionRecord>();

  // Chains a connection has been opened for this run. Only these have a smoldot
  // database worth snapshotting.
  const connectedGenesisHashes = new Set<string>();

  const lifecycleWatches = createLifecycleWatches((genesisHash, lifecycle) => {
    scope.postMessage({ type: 'lifecycle', genesisHash, lifecycle });
  });

  function initialize(request: InitRequest): void {
    const building = deps.build(request);
    built = building;

    // `ready` is posted only once the build resolves, so a build that throws leaves every chain on RPC.
    building.then(
      ({ genesisHashes }) => {
        scope.postMessage({ type: 'ready', genesisHashes });
      },
      (error: unknown) => {
        console.error('[network] the light client could not be built', error);
        scope.postMessage({ type: 'initFailed', message: errorMessage(error) });
      },
    );
  }

  // The connection ends on the drain loop's end, a failure, or `close`, and `close`
  // is followed by the drain loop's end: close the watch only once.
  function stopWatching(record: ConnectionRecord): void {
    if (!record.watching) return;

    record.watching = false;
    lifecycleWatches.close(record.genesisHash);
  }

  async function connect(id: number, genesisHash: GenesisHash): Promise<void> {
    const record: ConnectionRecord = { genesisHash, queued: [], connection: null, closed: false, watching: false };
    connections.set(id, record);

    try {
      if (!built) throw new Error('[network] the light client was not built — no init arrived before connect');

      const { handle, loadLightSpecs } = await built;

      // The provider rejects `loadDatabase` and `connect` for a chain whose spec,
      // or whose relay's spec, it has not received. A fetch that failed is retried
      // here on the lane's next attempt.
      await loadLightSpecs();

      // Seed the finalized state stored by a previous run, so this client resumes
      // instead of syncing from the chain-spec checkpoint. Best-effort: a failure
      // here costs a cold sync, and must not stop the connection.
      await handle.loadDatabase(genesisHash).catch((error: unknown) => {
        console.warn(`[network] could not restore light-client state for ${genesisHash}`, error);
      });

      const connection = await handle.connect(genesisHash);
      connectedGenesisHashes.add(genesisHash);

      if (record.closed) {
        connection.close();
        return;
      }

      record.connection = connection;
      scope.postMessage({ type: 'opened', id });

      record.watching = true;
      lifecycleWatches.open(genesisHash, () => handle.lifecycle(genesisHash));

      for (const raw of record.queued) {
        connection.send(raw);
      }
      record.queued.length = 0;

      // Draining is not optional: frames queue until taken, and once the
      // backlog hits the connection's budget further sends come back as
      // JSON-RPC errors instead of being queued.
      for (;;) {
        const response = await connection.nextResponse();
        if (response === undefined) break;

        scope.postMessage({ type: 'response', id, raw: response });
      }

      if (!record.closed) scope.postMessage({ type: 'ended', id });
    } catch (error) {
      console.error(`[network] light client failed for ${genesisHash}`, error);
      // A refused connect (such as one past the 32-connection cap) lands here. A
      // connection the main thread closed is not reported back.
      if (!record.closed) scope.postMessage({ type: 'failed', id, message: errorMessage(error) });
    } finally {
      stopWatching(record);
      connections.delete(id);
    }
  }

  function send(id: number, raw: string): void {
    const record = connections.get(id);
    if (!record || record.closed) return;

    if (record.connection) {
      record.connection.send(raw);
    } else {
      record.queued.push(raw);
    }
  }

  function close(id: number): void {
    const record = connections.get(id);
    if (!record) return;

    record.closed = true;
    record.connection?.close();
    record.connection = null;
    stopWatching(record);
  }

  async function saveConnectedDatabases(): Promise<void> {
    // A build that failed was logged and posted as `initFailed` when it did.
    const client = await built?.catch(() => null);
    if (!client) return;

    for (const genesisHash of connectedGenesisHashes) {
      try {
        // `false` means the chain has finalized nothing yet — the sanctioned skip, not
        // a failure.
        await client.handle.saveDatabase(genesisHash);
      } catch (error) {
        // One chain's snapshot failing must not stop the others.
        console.warn(`[network] could not store light-client state for ${genesisHash}`, error);
      }
    }
  }

  scope.addEventListener('message', ({ data: request }) => {
    switch (request.type) {
      case 'init':
        initialize(request);
        break;
      case 'connect':
        void connect(request.id, request.genesisHash);
        break;
      case 'send':
        send(request.id, request.raw);
        break;
      case 'close':
        close(request.id);
        break;
      case 'save':
        void saveConnectedDatabases();
        break;
      default:
        request satisfies never;
    }
  });
}

createLightClientHost(self);
