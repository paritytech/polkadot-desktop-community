import { type ChainLifecycle } from '@parity/truapi-provider';
import { type JsonRpcRequest } from '@polkadot-api/json-rpc-provider';
import * as v from 'valibot';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { genesisHash } from '../chain/schemas';
import { type GenesisHash } from '../chain/types';

import {
  connectLightClientWorker,
  createLifecycleReplay,
  createLightClientProvider,
  createLightClientStarter,
  startDatabaseSaveLoop,
} from './lightClient';
import { type LightClientStack, type LightClientWorkerEvent, type LightClientWorkerRequest } from './types';

type LightClientWorker = Parameters<typeof connectLightClientWorker>[0];
type LightClientClient = Awaited<ReturnType<typeof connectLightClientWorker>>;
type LightClientConnectionEvents = Parameters<LightClientClient['connect']>[1];

// Only `blockAnnounces` is the count the app shows, so the others differ from it.
function peersOf(blockAnnounces: number): ChainLifecycle['peers'] {
  return { blockAnnounces, transactions: 90, grandpa: 91, statement: 92 };
}

type Deferred<T> = {
  promise: Promise<T>;
  resolve: (value: T) => void;
  reject: (error: unknown) => void;
};

function deferred<T>(): Deferred<T> {
  let resolve: (value: T) => void = () => {};
  let reject: (error: unknown) => void = () => {};
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });

  return { promise, resolve, reject };
}

const CHAIN = v.parse(genesisHash, '0x91b171bb158e2d3848fa23a9f1c25182fb8e20313b2c1eb49219da7a70ce90c3');
const OTHER_CHAIN = v.parse(genesisHash, '0x8c27ddf678c2ae9bef0efebfc485a9309f3d735c6d3fbb8d947afc3ace0e80f4');

const STACK: LightClientStack = { pointer: 'polkadotapp://stack?key=0x01&url=https://stack', descriptor: new Uint8Array([7]) };

const INIT = {
  type: 'init',
  pointer: STACK.pointer,
  descriptor: STACK.descriptor,
  logLevel: 'off',
} satisfies LightClientWorkerRequest;

function lifecycleAt(at: number): ChainLifecycle {
  return { phase: { kind: 'syncing', at, target: 100 }, peers: peersOf(3), health: { kind: 'ok' } };
}

function createFakeWorker() {
  const listeners = new Map<string, ((event: MessageEvent<LightClientWorkerEvent>) => void)[]>();
  const initPosted = deferred<void>();

  function addEventListener(type: 'message', listener: (event: MessageEvent<LightClientWorkerEvent>) => void): void;
  function addEventListener(type: 'error' | 'messageerror', listener: (event: Event) => void): void;
  // The implementation takes the narrower listener: an `(event: Event) => void` one is not compatible with the
  // first overload under strictFunctionTypes. An `error` therefore fires as a `MessageEvent` too.
  function addEventListener(type: string, listener: (event: MessageEvent<LightClientWorkerEvent>) => void): void {
    listeners.set(type, [...(listeners.get(type) ?? []), listener]);
  }

  function dispatch(event: MessageEvent<LightClientWorkerEvent>): void {
    for (const listener of listeners.get(event.type) ?? []) {
      listener(event);
    }
  }

  const worker = {
    postMessage: vi.fn((request: LightClientWorkerRequest) => {
      if (request.type === 'init') initPosted.resolve();
    }),
    addEventListener,
    terminate: vi.fn(),
  } satisfies LightClientWorker;

  return {
    worker,
    initPosted: initPosted.promise,
    emit(event: LightClientWorkerEvent): void {
      dispatch(new MessageEvent('message', { data: event }));
    },
    fireError(): void {
      dispatch(new MessageEvent('error'));
    },
    fireMessageError(): void {
      dispatch(new MessageEvent('messageerror'));
    },
    // The ids `connect` assigned, in the order the connections were opened.
    connectionIds(): number[] {
      return worker.postMessage.mock.calls.flatMap(([request]) => (request.type === 'connect' ? [request.id] : []));
    },
  };
}

function createConnectionEvents() {
  return {
    onOpened: vi.fn(),
    onResponse: vi.fn<(raw: string) => void>(),
    onEnded: vi.fn(),
    onFailed: vi.fn<(message: string) => void>(),
  } satisfies LightClientConnectionEvents;
}

async function readyClient() {
  const fake = createFakeWorker();
  const onLifecycle = vi.fn();
  const starting = connectLightClientWorker(fake.worker, INIT, onLifecycle);
  fake.emit({ type: 'ready', genesisHashes: [CHAIN] });

  return { fake, onLifecycle, client: await starting };
}

describe('connectLightClientWorker', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('posts init and resolves with the genesis hashes on ready', async () => {
    const fake = createFakeWorker();
    const starting = connectLightClientWorker(fake.worker, INIT, vi.fn());

    expect(fake.worker.postMessage).toHaveBeenCalledWith(INIT);

    fake.emit({ type: 'ready', genesisHashes: ['0xaa'] });
    const client = await starting;

    expect(client.genesisHashes.has('0xaa')).toBe(true);
  });

  it('rejects with the message and terminates the worker on initFailed', async () => {
    const fake = createFakeWorker();
    const starting = connectLightClientWorker(fake.worker, INIT, vi.fn());

    fake.emit({ type: 'initFailed', message: 'no stack' });

    await expect(starting).rejects.toThrow(/^\[network\] the light-client worker failed to start.*no stack/);
    expect(fake.worker.terminate).toHaveBeenCalledTimes(1);
  });

  it('rejects and terminates the worker on an error before ready', async () => {
    const fake = createFakeWorker();
    const starting = connectLightClientWorker(fake.worker, INIT, vi.fn());

    fake.fireError();

    await expect(starting).rejects.toThrow(/^\[network\] the light-client worker failed to start/);
    expect(fake.worker.terminate).toHaveBeenCalledTimes(1);
  });

  it('rejects and terminates the worker on a messageerror before ready', async () => {
    const fake = createFakeWorker();
    const starting = connectLightClientWorker(fake.worker, INIT, vi.fn());

    fake.fireMessageError();

    await expect(starting).rejects.toThrow(/^\[network\] the light-client worker failed to start/);
    expect(fake.worker.terminate).toHaveBeenCalledTimes(1);
  });

  it('logs an error and a messageerror after ready, and keeps the worker', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { fake } = await readyClient();

    fake.fireError();
    fake.fireMessageError();

    expect(fake.worker.terminate).toHaveBeenCalledTimes(0);
    expect(consoleError).toHaveBeenCalledTimes(2);
  });

  it('routes each event to the connection with its id', async () => {
    const { fake, client } = await readyClient();
    const first = createConnectionEvents();
    const second = createConnectionEvents();

    client.connect(CHAIN, first);
    client.connect(OTHER_CHAIN, second);
    const [firstId = -1, secondId = -1] = fake.connectionIds();

    expect(firstId).not.toBe(secondId);

    fake.emit({ type: 'opened', id: secondId });
    fake.emit({ type: 'response', id: secondId, raw: '{"a":1}' });
    fake.emit({ type: 'failed', id: secondId, message: 'connection cap' });

    expect(second.onOpened).toHaveBeenCalledTimes(1);
    expect(second.onResponse).toHaveBeenCalledWith('{"a":1}');
    expect(second.onFailed).toHaveBeenCalledWith('connection cap');
    expect(first.onOpened).toHaveBeenCalledTimes(0);
    expect(first.onResponse).toHaveBeenCalledTimes(0);
    expect(first.onFailed).toHaveBeenCalledTimes(0);

    // `failed` ended the second connection, so nothing more reaches it.
    fake.emit({ type: 'response', id: secondId, raw: '{"b":2}' });
    expect(second.onResponse).toHaveBeenCalledTimes(1);

    fake.emit({ type: 'ended', id: firstId });
    fake.emit({ type: 'response', id: firstId, raw: '{"c":3}' });

    expect(first.onEnded).toHaveBeenCalledTimes(1);
    expect(first.onResponse).toHaveBeenCalledTimes(0);
    expect(second.onEnded).toHaveBeenCalledTimes(0);
  });

  it('posts send and close for a connection, and drops its events after close', async () => {
    const { fake, client } = await readyClient();
    const events = createConnectionEvents();

    const connection = client.connect(CHAIN, events);
    const [id] = fake.connectionIds();

    expect(fake.worker.postMessage).toHaveBeenLastCalledWith({ type: 'connect', id, genesisHash: CHAIN });

    connection.send('{"a":1}');
    expect(fake.worker.postMessage).toHaveBeenLastCalledWith({ type: 'send', id, raw: '{"a":1}' });

    connection.close();
    expect(fake.worker.postMessage).toHaveBeenLastCalledWith({ type: 'close', id });

    fake.emit({ type: 'opened', id: id ?? -1 });
    fake.emit({ type: 'response', id: id ?? -1, raw: '{"b":2}' });
    fake.emit({ type: 'ended', id: id ?? -1 });

    expect(events.onOpened).toHaveBeenCalledTimes(0);
    expect(events.onResponse).toHaveBeenCalledTimes(0);
    expect(events.onEnded).toHaveBeenCalledTimes(0);
  });

  it('hands each lifecycle event to the listener', async () => {
    const { fake, onLifecycle } = await readyClient();

    fake.emit({ type: 'lifecycle', genesisHash: CHAIN, lifecycle: lifecycleAt(1) });
    fake.emit({ type: 'lifecycle', genesisHash: CHAIN, lifecycle: null });

    expect(onLifecycle.mock.calls).toEqual([
      [CHAIN, lifecycleAt(1)],
      [CHAIN, null],
    ]);
  });

  it("logs each log event through the console's level, before and after ready", async () => {
    const consoleWarn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const consoleInfo = vi.spyOn(console, 'info').mockImplementation(() => {});
    const fake = createFakeWorker();
    const starting = connectLightClientWorker(fake.worker, INIT, vi.fn());

    fake.emit({ type: 'log', level: 'warn', values: ['x', 'Error: boom'] });
    expect(consoleWarn).toHaveBeenCalledWith('x', 'Error: boom');

    fake.emit({ type: 'ready', genesisHashes: [CHAIN] });
    await starting;
    fake.emit({ type: 'log', level: 'info', values: ['Database starting at #1'] });

    expect(consoleInfo).toHaveBeenCalledWith('Database starting at #1');
    expect(consoleWarn).toHaveBeenCalledTimes(1);
  });

  it('posts save', async () => {
    const { fake, client } = await readyClient();

    client.save();

    expect(fake.worker.postMessage).toHaveBeenLastCalledWith({ type: 'save' });
  });
});

describe('createLifecycleReplay', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('replays the latest lifecycle of each chain to a new listener, and forgets a chain on null', () => {
    const replay = createLifecycleReplay();

    replay.report(CHAIN, lifecycleAt(1));
    replay.report(OTHER_CHAIN, lifecycleAt(2));
    replay.report(CHAIN, lifecycleAt(3));
    replay.report(OTHER_CHAIN, null);

    const listener = vi.fn();
    replay.subscribe(listener);

    expect(listener.mock.calls).toEqual([[CHAIN, lifecycleAt(3)]]);
  });

  it('keeps telling the other listeners when one throws', () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const replay = createLifecycleReplay();
    const listener = vi.fn();

    replay.subscribe(() => {
      throw new Error('listener broke');
    });
    replay.subscribe(listener);

    expect(() => replay.report(CHAIN, lifecycleAt(1))).not.toThrow();
    expect(listener).toHaveBeenCalledWith(CHAIN, lifecycleAt(1));
    expect(consoleError).toHaveBeenCalledWith('[network] a light-client lifecycle listener threw', expect.any(Error));
  });

  it('stops telling a listener once it unsubscribes', () => {
    const replay = createLifecycleReplay();
    const listener = vi.fn();

    const unsubscribe = replay.subscribe(listener);
    unsubscribe();
    replay.report(CHAIN, lifecycleAt(1));

    expect(listener).toHaveBeenCalledTimes(0);
  });
});

function createWorkerLoader() {
  const workers: ReturnType<typeof createFakeWorker>[] = [];
  const loadWorker = vi.fn(() => {
    const fake = createFakeWorker();
    workers.push(fake);

    return Promise.resolve(fake.worker);
  });

  function worker(index: number): ReturnType<typeof createFakeWorker> {
    const fake = workers[index];
    if (!fake) throw new Error(`worker ${index} was never loaded`);

    return fake;
  }

  return { loadWorker, worker };
}

describe('createLightClientStarter', () => {
  it('rejects without a stack and loads no worker', async () => {
    const { loadWorker } = createWorkerLoader();
    const starter = createLightClientStarter(loadWorker, vi.fn());

    await expect(starter.getClient()).rejects.toThrow('[network] light client has no stack — initLightClient was not called');
    expect(loadWorker).toHaveBeenCalledTimes(0);
  });

  it('shares one start between concurrent calls', async () => {
    const { loadWorker, worker } = createWorkerLoader();
    const starter = createLightClientStarter(loadWorker, vi.fn());
    starter.setStack(STACK);

    const first = starter.getClient();
    const second = starter.getClient();
    await worker(0).initPosted;
    worker(0).emit({ type: 'ready', genesisHashes: [CHAIN] });

    expect(await first).toBe(await second);
    expect(loadWorker).toHaveBeenCalledTimes(1);
  });

  it('supports no chain before ready, and the chains ready names after it', async () => {
    const { loadWorker, worker } = createWorkerLoader();
    const starter = createLightClientStarter(loadWorker, vi.fn());
    starter.setStack(STACK);

    const starting = starter.getClient();
    await worker(0).initPosted;

    expect(worker(0).worker.postMessage).toHaveBeenCalledWith({
      type: 'init',
      pointer: STACK.pointer,
      descriptor: STACK.descriptor,
      logLevel: expect.any(String),
    });
    expect(starter.hasSupport(CHAIN)).toBe(false);

    worker(0).emit({ type: 'ready', genesisHashes: [CHAIN] });
    await starting;

    expect(starter.hasSupport(CHAIN)).toBe(true);
    expect(starter.hasSupport(OTHER_CHAIN)).toBe(false);
  });

  it('drops a failed start, so the next call loads a fresh worker', async () => {
    const { loadWorker, worker } = createWorkerLoader();
    const starter = createLightClientStarter(loadWorker, vi.fn());
    starter.setStack(STACK);

    const failing = starter.getClient();
    await worker(0).initPosted;
    worker(0).fireError();

    await expect(failing).rejects.toThrow(/^\[network\] the light-client worker failed to start/);
    expect(starter.hasSupport(CHAIN)).toBe(false);

    const retrying = starter.getClient();
    await worker(1).initPosted;
    worker(1).emit({ type: 'ready', genesisHashes: [CHAIN] });
    await retrying;

    expect(loadWorker).toHaveBeenCalledTimes(2);
    expect(starter.hasSupport(CHAIN)).toBe(true);
  });
});

function request(id: number) {
  return { jsonrpc: '2.0', id, method: 'chain_getHeader' } satisfies JsonRpcRequest;
}

// `connect` keeps the events it is given, so a test plays the worker's side by calling them.
function createFakeClient() {
  const connection = { send: vi.fn<(raw: string) => void>(), close: vi.fn() };
  const opened: LightClientConnectionEvents[] = [];

  const client = {
    genesisHashes: new Set<string>([CHAIN]),
    connect: vi.fn((_genesisHash: GenesisHash, events: LightClientConnectionEvents) => {
      opened.push(events);

      return connection;
    }),
    save: vi.fn(),
  } satisfies LightClientClient;

  return {
    client,
    connection,
    events(): LightClientConnectionEvents {
      const events = opened[0];
      if (!events) throw new Error('the client was never connected');

      return events;
    },
  };
}

describe('createLightClientProvider', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('reports connecting, then connected on opened, and delivers each response parsed', async () => {
    const fake = createFakeClient();
    const client = Promise.resolve(fake.client);
    const onStatusChanged = vi.fn();
    const onMessage = vi.fn();

    createLightClientProvider(CHAIN, onStatusChanged, vi.fn(), { getClient: () => client })(onMessage);
    expect(onStatusChanged.mock.calls).toEqual([['connecting']]);

    await client;
    expect(fake.client.connect).toHaveBeenCalledWith(CHAIN, expect.any(Object));

    fake.events().onOpened();
    fake.events().onResponse('{"a":1}');

    expect(onStatusChanged.mock.calls).toEqual([['connecting'], ['connected']]);
    expect(onMessage).toHaveBeenCalledWith({ a: 1 });
  });

  it('sends each message stringified, in order, including those sent before the client resolved', async () => {
    const fake = createFakeClient();
    const starting = deferred<LightClientClient>();

    const connection = createLightClientProvider(CHAIN, vi.fn(), vi.fn(), { getClient: () => starting.promise })(vi.fn());
    connection.send(request(1));
    connection.send(request(2));
    starting.resolve(fake.client);
    await starting.promise;
    connection.send(request(3));

    expect(fake.connection.send.mock.calls).toEqual([
      [JSON.stringify(request(1))],
      [JSON.stringify(request(2))],
      [JSON.stringify(request(3))],
    ]);
  });

  it('reports disconnected and halts when the connection ends', async () => {
    const fake = createFakeClient();
    const client = Promise.resolve(fake.client);
    const onStatusChanged = vi.fn();
    const onHalt = vi.fn();

    createLightClientProvider(CHAIN, onStatusChanged, onHalt, { getClient: () => client })(vi.fn());
    await client;
    fake.events().onOpened();
    fake.events().onEnded();

    expect(onStatusChanged).toHaveBeenLastCalledWith('disconnected');
    expect(onHalt).toHaveBeenCalledTimes(1);
    expect(onHalt).toHaveBeenCalledWith();
  });

  it('reports disconnected and halts with an Error carrying the message on failed, leaving the log to the worker', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const fake = createFakeClient();
    const client = Promise.resolve(fake.client);
    const onStatusChanged = vi.fn();
    const onHalt = vi.fn();

    createLightClientProvider(CHAIN, onStatusChanged, onHalt, { getClient: () => client })(vi.fn());
    await client;
    fake.events().onFailed('connection cap');

    expect(consoleError).toHaveBeenCalledTimes(0);
    expect(onStatusChanged).toHaveBeenLastCalledWith('disconnected');
    expect(onHalt).toHaveBeenCalledTimes(1);
    expect(onHalt).toHaveBeenCalledWith(new Error('connection cap'));
  });

  it('logs, reports disconnected and halts when the client cannot start', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const error = new Error('no worker');
    const onStatusChanged = vi.fn();
    const halted = deferred<unknown>();

    createLightClientProvider(CHAIN, onStatusChanged, halted.resolve, { getClient: () => Promise.reject(error) })(vi.fn());

    expect(await halted.promise).toBe(error);
    expect(consoleError).toHaveBeenCalledWith(`[network] light client failed for ${CHAIN}`, error);
    expect(onStatusChanged).toHaveBeenLastCalledWith('disconnected');
  });

  it('never halts after disconnect, and closes the connection', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const fake = createFakeClient();
    const client = Promise.resolve(fake.client);
    const onStatusChanged = vi.fn();
    const onHalt = vi.fn();

    const connection = createLightClientProvider(CHAIN, onStatusChanged, onHalt, { getClient: () => client })(vi.fn());
    await client;
    fake.events().onOpened();
    connection.disconnect();
    fake.events().onEnded();
    fake.events().onFailed('closed');

    expect(fake.connection.close).toHaveBeenCalledTimes(1);
    expect(onHalt).toHaveBeenCalledTimes(0);
    expect(onStatusChanged).not.toHaveBeenCalledWith('disconnected');
    expect(consoleError).toHaveBeenCalledTimes(0);
  });

  it('never connects when disconnected before the client resolves', async () => {
    const fake = createFakeClient();
    const starting = deferred<LightClientClient>();
    const onHalt = vi.fn();

    const connection = createLightClientProvider(CHAIN, vi.fn(), onHalt, { getClient: () => starting.promise })(vi.fn());
    connection.disconnect();
    starting.resolve(fake.client);
    await starting.promise;

    expect(fake.client.connect).toHaveBeenCalledTimes(0);
    expect(onHalt).toHaveBeenCalledTimes(0);
  });

  it('halts with the parse error and closes the connection when a frame is not JSON', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const fake = createFakeClient();
    const client = Promise.resolve(fake.client);
    const onStatusChanged = vi.fn();
    const onHalt = vi.fn();
    const onMessage = vi.fn();

    createLightClientProvider(CHAIN, onStatusChanged, onHalt, { getClient: () => client })(onMessage);
    await client;
    fake.events().onOpened();
    fake.events().onResponse('not json');
    fake.events().onResponse('{"a":1}');
    fake.events().onEnded();

    expect(consoleError).toHaveBeenCalledWith(`[network] light client failed for ${CHAIN}`, expect.any(SyntaxError));
    expect(fake.connection.close).toHaveBeenCalledTimes(1);
    expect(onStatusChanged.mock.calls).toEqual([['connecting'], ['connected'], ['disconnected']]);
    expect(onHalt).toHaveBeenCalledTimes(1);
    expect(onHalt).toHaveBeenCalledWith(expect.any(SyntaxError));
    expect(onMessage).toHaveBeenCalledTimes(0);
  });

  it('halts with the error and closes the connection when reporting connected throws', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const fake = createFakeClient();
    const client = Promise.resolve(fake.client);
    const error = new Error('status consumer broke');
    const onStatusChanged = vi.fn((status: string) => {
      if (status === 'connected') throw error;
    });
    const onHalt = vi.fn();

    createLightClientProvider(CHAIN, onStatusChanged, onHalt, { getClient: () => client })(vi.fn());
    await client;
    fake.events().onOpened();

    expect(fake.connection.close).toHaveBeenCalledTimes(1);
    expect(onStatusChanged).toHaveBeenLastCalledWith('disconnected');
    expect(onHalt).toHaveBeenCalledTimes(1);
    expect(onHalt).toHaveBeenCalledWith(error);
  });

  it('halts with the error and closes the connection when onMessage throws', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const fake = createFakeClient();
    const client = Promise.resolve(fake.client);
    const onHalt = vi.fn();
    const error = new Error('consumer broke');

    createLightClientProvider(CHAIN, vi.fn(), onHalt, { getClient: () => client })(() => {
      throw error;
    });
    await client;
    fake.events().onResponse('{"a":1}');

    expect(fake.connection.close).toHaveBeenCalledTimes(1);
    expect(onHalt).toHaveBeenCalledWith(error);
  });

  it('logs and reports disconnected, but never halts, when the client cannot start after disconnect', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const error = new Error('no worker');
    const starting = deferred<LightClientClient>();
    const onStatusChanged = vi.fn();
    const onHalt = vi.fn();

    const connection = createLightClientProvider(CHAIN, onStatusChanged, onHalt, {
      getClient: () => starting.promise,
    })(vi.fn());
    connection.disconnect();
    starting.reject(error);
    await starting.promise.catch(() => {});

    expect(consoleError).toHaveBeenCalledWith(`[network] light client failed for ${CHAIN}`, error);
    expect(onStatusChanged).toHaveBeenLastCalledWith('disconnected');
    expect(onHalt).toHaveBeenCalledTimes(0);
  });
});

describe('startDatabaseSaveLoop', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('warns and keeps ticking when the light client cannot be reached', async () => {
    vi.useFakeTimers();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const error = new Error('no worker');
    const getClient = vi.fn(() => Promise.reject(error));

    const stop = startDatabaseSaveLoop(getClient);
    await vi.advanceTimersByTimeAsync(5 * 60 * 1000);
    stop();

    expect(getClient).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith('[network] could not reach the light client to store its state', error);
  });
});
