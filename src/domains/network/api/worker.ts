import init, {
  type ChainLifecycle,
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
  subscribe(listener: LightClientLifecycleListener): VoidFunction;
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

type LightClientHostDeps = {
  build: (request: InitRequest) => Promise<BuiltLightClient>;
  lifecycleWatches: LifecycleWatches;
};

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

// One running watch per chain while any connection to it is open. `null` tells the
// listeners the chain has no light-client state any more: its connections all closed,
// or its watch ended or failed.
export function createLifecycleWatches(): LifecycleWatches {
  const openConnections = new Map<GenesisHash, number>();
  const running = new Map<GenesisHash, ChainLifecycleWatch>();
  const latest = new Map<GenesisHash, ChainLifecycle>();
  const listeners = new Set<LightClientLifecycleListener>();

  // A listener that throws must not end a watch, keep the other listeners from
  // hearing, or reach the provider that opened the watch.
  function tell(listener: LightClientLifecycleListener, genesisHash: GenesisHash, lifecycle: ChainLifecycle | null): void {
    try {
      listener(genesisHash, lifecycle);
    } catch (error) {
      console.error('[network] a light-client lifecycle listener threw', error);
    }
  }

  function report(genesisHash: GenesisHash, lifecycle: ChainLifecycle | null): void {
    if (lifecycle) {
      latest.set(genesisHash, lifecycle);
    } else {
      latest.delete(genesisHash);
    }

    for (const listener of listeners) {
      tell(listener, genesisHash, lifecycle);
    }
  }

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
    subscribe(listener: LightClientLifecycleListener): VoidFunction {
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

async function buildLightClient(request: InitRequest): Promise<BuiltLightClient> {
  await init({ module_or_path: wasmUrl });
  setLogLevel(request.logLevel);

  const builder = new ChainProviderBuilder();
  builder.setStack(request.pointer, request.descriptor);

  // Without a store every chain syncs from its chain-spec checkpoint on every run.
  // The provider reads at most once per chain, on that chain's first add. Two stacks
  // can share a genesis hash, so the store is keyed on the provider's `stack`
  // argument too.
  builder.setStorage(lightClientRepository);

  const locations = builder.lightSpecs().map(({ genesisHash, url }) => ({ genesisHash, url }));
  const handle = builder.build();

  const loadLightSpecs = createLightSpecLoader(locations, handle);
  void loadLightSpecs();

  // Reported only after `build()` succeeds, so a build that throws leaves every chain on RPC.
  return { handle, genesisHashes: locations.map(({ genesisHash }) => genesisHash.toLowerCase()), loadLightSpecs };
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export function createLightClientHost(
  scope: LightClientWorkerScope,
  deps: LightClientHostDeps = { build: buildLightClient, lifecycleWatches: createLifecycleWatches() },
): void {
  let built: Promise<BuiltLightClient> | null = null;
  const connections = new Map<number, ConnectionRecord>();

  // Chains a connection has been opened for this run. Only these have a smoldot
  // database worth snapshotting — an RPC-mode chain has none at all.
  const connectedGenesisHashes = new Set<string>();

  deps.lifecycleWatches.subscribe((genesisHash, lifecycle) => {
    scope.postMessage({ type: 'lifecycle', genesisHash, lifecycle });
  });

  function initialize(request: InitRequest): void {
    const building = deps.build(request);
    built = building;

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
    deps.lifecycleWatches.close(record.genesisHash);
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
      deps.lifecycleWatches.open(genesisHash, () => handle.lifecycle(genesisHash));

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

    const supportedGenesisHashes = new Set(client.genesisHashes);

    for (const genesisHash of connectedGenesisHashes) {
      // RPC-mode chains reach `connect` too, but have no smoldot database behind them.
      if (!supportedGenesisHashes.has(genesisHash)) continue;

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
    }
  });
}

createLightClientHost(self);
