// @vitest-environment happy-dom
import { type ChainLifecycle } from '@parity/truapi-provider';
import * as v from 'valibot';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { genesisHash } from '../chain/schemas';

import { type LightClientWorkerEvent, type LightClientWorkerRequest } from './types';
import { createLifecycleWatches, createLightClientHost, createLightSpecLoader } from './worker';

const A = { genesisHash: '0xaa', url: 'https://spec/a' };
const B = { genesisHash: '0xbb', url: 'https://spec/b' };

const bytesA = new Uint8Array([1]);
const bytesB = new Uint8Array([2]);

function bytesFor(url: string): Uint8Array {
  return url === A.url ? bytesA : bytesB;
}

describe('createLightSpecLoader', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('fetches each spec once when called concurrently', async () => {
    const handle = { addLightSpec: vi.fn() };
    const fetchLightSpec = vi.fn((url: string) => Promise.resolve(bytesFor(url)));
    const ensure = createLightSpecLoader([A, B], handle, fetchLightSpec);

    await Promise.all([ensure(), ensure()]);

    expect(fetchLightSpec).toHaveBeenCalledTimes(2);
    expect(fetchLightSpec).toHaveBeenCalledWith(A.url);
    expect(fetchLightSpec).toHaveBeenCalledWith(B.url);
    expect(handle.addLightSpec).toHaveBeenCalledTimes(2);
    expect(handle.addLightSpec).toHaveBeenCalledWith('0xaa', bytesA);
    expect(handle.addLightSpec).toHaveBeenCalledWith('0xbb', bytesB);
  });

  it('adds the specs that arrived when one fetch fails, and resolves', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const handle = { addLightSpec: vi.fn() };
    const fetchLightSpec = vi.fn((url: string) =>
      url === B.url ? Promise.reject(new Error('offline')) : Promise.resolve(bytesFor(url)),
    );
    const ensure = createLightSpecLoader([A, B], handle, fetchLightSpec);

    await expect(ensure()).resolves.toBeUndefined();

    expect(handle.addLightSpec).toHaveBeenCalledTimes(1);
    expect(handle.addLightSpec).toHaveBeenCalledWith('0xaa', bytesA);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]?.[0]).toContain('0xbb');
    expect(warn.mock.calls[0]?.[0]).toContain('https://spec/b');
  });

  it('fetches only the missing spec on the next call', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const handle = { addLightSpec: vi.fn() };
    const fetchLightSpec = vi.fn((url: string) =>
      url === B.url ? Promise.reject(new Error('offline')) : Promise.resolve(bytesFor(url)),
    );
    const ensure = createLightSpecLoader([A, B], handle, fetchLightSpec);

    await ensure();
    fetchLightSpec.mockClear();
    handle.addLightSpec.mockClear();
    fetchLightSpec.mockImplementation((url: string) => Promise.resolve(bytesFor(url)));

    await ensure();

    expect(fetchLightSpec).toHaveBeenCalledTimes(1);
    expect(fetchLightSpec).toHaveBeenCalledWith(B.url);
    expect(handle.addLightSpec).toHaveBeenCalledTimes(1);
    expect(handle.addLightSpec).toHaveBeenCalledWith('0xbb', bytesB);
  });

  it('fetches again a spec the provider refused', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const handle = {
      addLightSpec: vi.fn((genesisHash: string) => {
        if (genesisHash === B.genesisHash) throw new Error('sha256 mismatch');
      }),
    };
    const fetchLightSpec = vi.fn((url: string) => Promise.resolve(bytesFor(url)));
    const ensure = createLightSpecLoader([A, B], handle, fetchLightSpec);

    await ensure();
    fetchLightSpec.mockClear();

    await ensure();

    expect(fetchLightSpec).toHaveBeenCalledTimes(1);
    expect(fetchLightSpec).toHaveBeenCalledWith(B.url);
  });
});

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

function noop() {}

const CHAIN = v.parse(genesisHash, '0x91b171bb158e2d3848fa23a9f1c25182fb8e20313b2c1eb49219da7a70ce90c3');
const OTHER_CHAIN = v.parse(genesisHash, '0x8c27ddf678c2ae9bef0efebfc485a9309f3d735c6d3fbb8d947afc3ace0e80f4');

function lifecycleAt(at: number): ChainLifecycle {
  return { phase: { kind: 'syncing', at, target: 100 }, peers: 3, health: { kind: 'ok' } };
}

// Each `next()` is a read the spec settles. Awaiting a read after settling it resumes
// the spec only after the watch loop has handled it, since the loop awaited it first.
function createFakeWatch() {
  const reads: Deferred<ChainLifecycle | undefined>[] = [];

  const watch = {
    next: vi.fn(() => {
      const read = deferred<ChainLifecycle | undefined>();
      reads.push(read);

      return read.promise;
    }),
    close: vi.fn(),
  };

  function lastRead(): Deferred<ChainLifecycle | undefined> {
    const read = reads.at(-1);
    if (!read) throw new Error('the watch was never read');

    return read;
  }

  return {
    watch,
    async emit(lifecycle: ChainLifecycle | undefined) {
      const read = lastRead();
      read.resolve(lifecycle);
      await read.promise;
    },
    async fail(error: unknown) {
      const read = lastRead();
      read.reject(error);
      await read.promise.catch(noop);
    },
  };
}

describe('createLifecycleWatches', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('starts one watch per chain however many connections open it', () => {
    const watches = createLifecycleWatches();
    const fake = createFakeWatch();
    const watchLifecycle = vi.fn(() => fake.watch);

    watches.open(CHAIN, watchLifecycle);
    watches.open(CHAIN, watchLifecycle);

    expect(watchLifecycle).toHaveBeenCalledTimes(1);
  });

  it('hands each state to every listener', async () => {
    const watches = createLifecycleWatches();
    const fake = createFakeWatch();
    const first = vi.fn();
    const second = vi.fn();
    watches.subscribe(first);
    watches.subscribe(second);

    watches.open(CHAIN, () => fake.watch);
    await fake.emit(lifecycleAt(1));
    await fake.emit(lifecycleAt(2));

    for (const listener of [first, second]) {
      expect(listener.mock.calls).toEqual([
        [CHAIN, lifecycleAt(1)],
        [CHAIN, lifecycleAt(2)],
      ]);
    }
  });

  it('replays the latest state of every watched chain to a later listener', async () => {
    const watches = createLifecycleWatches();
    const fakeA = createFakeWatch();
    const fakeB = createFakeWatch();
    watches.open(CHAIN, () => fakeA.watch);
    watches.open(OTHER_CHAIN, () => fakeB.watch);
    await fakeA.emit(lifecycleAt(1));
    await fakeA.emit(lifecycleAt(2));
    await fakeB.emit(lifecycleAt(7));

    const listener = vi.fn();
    watches.subscribe(listener);

    expect(listener.mock.calls).toEqual([
      [CHAIN, lifecycleAt(2)],
      [OTHER_CHAIN, lifecycleAt(7)],
    ]);
  });

  it('closes the watch with the last connection and reports the chain gone when it ends', async () => {
    const watches = createLifecycleWatches();
    const fake = createFakeWatch();
    const listener = vi.fn();
    watches.subscribe(listener);
    watches.open(CHAIN, () => fake.watch);
    watches.open(CHAIN, () => fake.watch);
    await fake.emit(lifecycleAt(1));

    watches.close(CHAIN);
    expect(fake.watch.close).toHaveBeenCalledTimes(0);

    watches.close(CHAIN);
    expect(fake.watch.close).toHaveBeenCalledTimes(1);

    await fake.emit(undefined);
    expect(listener.mock.calls).toEqual([
      [CHAIN, lifecycleAt(1)],
      [CHAIN, null],
    ]);

    const later = vi.fn();
    watches.subscribe(later);
    expect(later).toHaveBeenCalledTimes(0);
  });

  it('reports the chain gone and warns when the watch cannot be opened', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const watches = createLifecycleWatches();
    const listener = vi.fn();
    watches.subscribe(listener);

    watches.open(CHAIN, () => {
      throw new Error('nothing is connected');
    });

    expect(listener.mock.calls).toEqual([[CHAIN, null]]);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('reports the chain gone and warns when a read rejects', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const watches = createLifecycleWatches();
    const fake = createFakeWatch();
    const listener = vi.fn();
    watches.subscribe(listener);
    watches.open(CHAIN, () => fake.watch);
    await fake.emit(lifecycleAt(1));

    await fake.fail(new Error('provider gone'));

    expect(listener.mock.calls).toEqual([
      [CHAIN, lifecycleAt(1)],
      [CHAIN, null],
    ]);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('keeps a reopened watch when the closed one ends after it', async () => {
    const watches = createLifecycleWatches();
    const oldFake = createFakeWatch();
    const newFake = createFakeWatch();
    const listener = vi.fn();
    watches.subscribe(listener);
    watches.open(CHAIN, () => oldFake.watch);
    await oldFake.emit(lifecycleAt(1));

    watches.close(CHAIN);
    watches.open(CHAIN, () => newFake.watch);
    await newFake.emit(lifecycleAt(2));
    await oldFake.emit(undefined);
    await newFake.emit(lifecycleAt(3));

    expect(listener.mock.calls).toEqual([
      [CHAIN, lifecycleAt(1)],
      [CHAIN, lifecycleAt(2)],
      [CHAIN, lifecycleAt(3)],
    ]);

    const later = vi.fn();
    watches.subscribe(later);
    expect(later.mock.calls).toEqual([[CHAIN, lifecycleAt(3)]]);
  });

  it('starts a new watch on the next open after one ended while connections stayed open', async () => {
    const watches = createLifecycleWatches();
    const ended = createFakeWatch();
    const next = createFakeWatch();
    const watchLifecycle = vi.fn().mockReturnValueOnce(ended.watch).mockReturnValueOnce(next.watch);
    watches.open(CHAIN, watchLifecycle);
    await ended.emit(undefined);

    watches.open(CHAIN, watchLifecycle);

    expect(watchLifecycle).toHaveBeenCalledTimes(2);
    expect(next.watch.next).toHaveBeenCalledTimes(1);
  });

  it('starts a new watch on the next open after one could not be opened', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const watches = createLifecycleWatches();
    const fake = createFakeWatch();
    const watchLifecycle = vi
      .fn()
      .mockImplementationOnce(() => {
        throw new Error('nothing is connected');
      })
      .mockReturnValueOnce(fake.watch);
    watches.open(CHAIN, watchLifecycle);

    watches.open(CHAIN, watchLifecycle);

    expect(watchLifecycle).toHaveBeenCalledTimes(2);
    expect(fake.watch.next).toHaveBeenCalledTimes(1);
  });

  it('keeps the watch and the other listeners going when a listener throws', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const watches = createLifecycleWatches();
    const fake = createFakeWatch();
    const listener = vi.fn();
    watches.subscribe(() => {
      throw new Error('observer bug');
    });
    watches.subscribe(listener);

    watches.open(CHAIN, () => fake.watch);
    await fake.emit(lifecycleAt(1));
    await fake.emit(lifecycleAt(2));

    expect(listener.mock.calls).toEqual([
      [CHAIN, lifecycleAt(1)],
      [CHAIN, lifecycleAt(2)],
    ]);
    expect(fake.watch.next).toHaveBeenCalledTimes(3);
    expect(fake.watch.close).toHaveBeenCalledTimes(0);
    expect(error).toHaveBeenCalledTimes(2);
  });

  it('lets nothing a listener throws escape open', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const watches = createLifecycleWatches();
    const listener = vi.fn();
    watches.subscribe(() => {
      throw new Error('observer bug');
    });
    watches.subscribe(listener);

    expect(() =>
      watches.open(CHAIN, () => {
        throw new Error('nothing is connected');
      }),
    ).not.toThrow();
    expect(listener.mock.calls).toEqual([[CHAIN, null]]);
  });

  it('ignores a close for a chain with no open connection', () => {
    const watches = createLifecycleWatches();
    const fake = createFakeWatch();
    const watchLifecycle = vi.fn(() => fake.watch);

    watches.close(CHAIN);
    watches.open(CHAIN, watchLifecycle);
    expect(watchLifecycle).toHaveBeenCalledTimes(1);

    watches.close(CHAIN);
    expect(fake.watch.close).toHaveBeenCalledTimes(1);
  });
});

// Each `nextResponse()` is a read the spec settles. Awaiting a read after settling it
// resumes the spec only after the drain loop has handled it, since the loop awaited it
// first, so the loop's next read is already pending by then.
function createFakeConnection() {
  const reads: Deferred<string | undefined>[] = [];
  const reading = deferred<void>();
  const closed = deferred<void>();

  function lastRead(): Deferred<string | undefined> {
    const read = reads.at(-1);
    if (!read) throw new Error('the connection was never read');

    return read;
  }

  const connection = {
    send: vi.fn<(raw: string) => void>(),
    nextResponse: vi.fn(() => {
      const read = deferred<string | undefined>();
      reads.push(read);
      reading.resolve();

      return read.promise;
    }),
    close: vi.fn(() => {
      reads.at(-1)?.resolve(undefined);
      closed.resolve();
    }),
  };

  return {
    connection,
    reading: reading.promise,
    closed: closed.promise,
    async respond(raw: string) {
      const read = lastRead();
      read.resolve(raw);
      await read.promise;
    },
    async end() {
      const read = lastRead();
      read.resolve(undefined);
      await read.promise;
    },
    async fail(error: unknown) {
      const read = lastRead();
      read.reject(error);
      await read.promise.catch(noop);
    },
    settled(): Promise<unknown> {
      return lastRead().promise.catch(noop);
    },
  };
}

type FakeConnection = ReturnType<typeof createFakeConnection>['connection'];

// `postMessage` is the spy every posted event lands on; `posted` resolves once an event
// of the type has been posted, however long ago.
function createFakeScope() {
  let listener: ((event: MessageEvent<LightClientWorkerRequest>) => void) | null = null;
  const waiting: { type: LightClientWorkerEvent['type']; resolve: VoidFunction }[] = [];

  const scope = {
    postMessage: vi.fn((event: LightClientWorkerEvent) => {
      for (const waiter of waiting.filter(({ type }) => type === event.type)) {
        waiter.resolve();
      }
    }),
    addEventListener: vi.fn((_type: 'message', next: (event: MessageEvent<LightClientWorkerRequest>) => void) => {
      listener = next;
    }),
  };

  function events(): LightClientWorkerEvent[] {
    return scope.postMessage.mock.calls.map(([event]) => event);
  }

  return {
    scope,
    events,
    request(request: LightClientWorkerRequest) {
      if (!listener) throw new Error('the host registered no message listener');
      listener(new MessageEvent('message', { data: request }));
    },
    posted(type: LightClientWorkerEvent['type']): Promise<void> {
      if (events().some(event => event.type === type)) return Promise.resolve();

      const posting = deferred<void>();
      waiting.push({ type, resolve: () => posting.resolve() });

      return posting.promise;
    },
  };
}

function createFakeHandle(connect: (genesisHash: string) => Promise<FakeConnection>) {
  const watch = createFakeWatch();
  const handle = {
    loadDatabase: vi.fn<(genesisHash: string) => Promise<boolean>>(() => Promise.resolve(true)),
    saveDatabase: vi.fn<(genesisHash: string) => Promise<boolean>>(() => Promise.resolve(true)),
    connect: vi.fn(connect),
    lifecycle: vi.fn((_genesisHash: string) => watch.watch),
  };

  return { handle, watch };
}

const INIT: LightClientWorkerRequest = {
  type: 'init',
  pointer: 'stack',
  descriptor: new Uint8Array([7]),
  logLevel: 'off',
};

async function startHost(
  handle: ReturnType<typeof createFakeHandle>['handle'],
  options: { genesisHashes?: string[]; loadLightSpecs?: () => Promise<void> } = {},
) {
  const fake = createFakeScope();
  const build = vi.fn(() =>
    Promise.resolve({
      handle,
      genesisHashes: options.genesisHashes ?? [CHAIN],
      loadLightSpecs: options.loadLightSpecs ?? (() => Promise.resolve()),
    }),
  );

  createLightClientHost(fake.scope, { build, lifecycleWatches: createLifecycleWatches() });
  fake.request(INIT);
  await fake.posted('ready');

  return { ...fake, build };
}

describe('createLightClientHost', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('posts ready with the genesis hashes the build reports', async () => {
    const { handle } = createFakeHandle(() => Promise.reject(new Error('unused')));

    const { events, build } = await startHost(handle, { genesisHashes: ['0xaa'] });

    expect(build).toHaveBeenCalledWith(INIT);
    expect(events()).toEqual([{ type: 'ready', genesisHashes: ['0xaa'] }]);
  });

  it("logs and posts initFailed with the error's message when the build rejects", async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const fake = createFakeScope();
    createLightClientHost(fake.scope, {
      build: () => Promise.reject(new Error('bad stack')),
      lifecycleWatches: createLifecycleWatches(),
    });

    fake.request(INIT);
    await fake.posted('initFailed');

    expect(fake.events()).toEqual([{ type: 'initFailed', message: 'bad stack' }]);
    expect(error).toHaveBeenCalledTimes(1);
  });

  it('posts failed for a connect before init', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const fake = createFakeScope();
    const build = vi.fn();
    createLightClientHost(fake.scope, { build, lifecycleWatches: createLifecycleWatches() });

    fake.request({ type: 'save' });
    fake.request({ type: 'connect', id: 1, genesisHash: CHAIN });
    await fake.posted('failed');

    expect(fake.events()).toEqual([{ type: 'failed', id: 1, message: expect.any(String) }]);
    expect(build).toHaveBeenCalledTimes(0);
  });

  it('posts failed for a connect after a rejected build', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const fake = createFakeScope();
    createLightClientHost(fake.scope, {
      build: () => Promise.reject(new Error('bad stack')),
      lifecycleWatches: createLifecycleWatches(),
    });
    fake.request(INIT);
    await fake.posted('initFailed');

    fake.request({ type: 'save' });
    fake.request({ type: 'connect', id: 1, genesisHash: CHAIN });
    await fake.posted('failed');

    expect(fake.events()).toEqual([
      { type: 'initFailed', message: 'bad stack' },
      { type: 'failed', id: 1, message: 'bad stack' },
    ]);
  });

  it('loads the light specs, then the database, then connects', async () => {
    const calls: string[] = [];
    const fakeConnection = createFakeConnection();
    const { handle } = createFakeHandle(() => {
      calls.push('connect');

      return Promise.resolve(fakeConnection.connection);
    });
    handle.loadDatabase.mockImplementation(() => {
      calls.push('loadDatabase');

      return Promise.resolve(true);
    });
    const { request } = await startHost(handle, {
      loadLightSpecs: () => {
        calls.push('loadLightSpecs');

        return Promise.resolve();
      },
    });

    request({ type: 'connect', id: 1, genesisHash: CHAIN });
    await fakeConnection.reading;

    expect(calls).toEqual(['loadLightSpecs', 'loadDatabase', 'connect']);
    expect(handle.loadDatabase).toHaveBeenCalledWith(CHAIN);
    expect(handle.connect).toHaveBeenCalledWith(CHAIN);
  });

  it('connects when loadDatabase rejects, and warns', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const fakeConnection = createFakeConnection();
    const { handle } = createFakeHandle(() => Promise.resolve(fakeConnection.connection));
    handle.loadDatabase.mockImplementation(() => Promise.reject(new Error('store gone')));
    const { request, events } = await startHost(handle);

    request({ type: 'connect', id: 1, genesisHash: CHAIN });
    await fakeConnection.reading;

    expect(events()).toContainEqual({ type: 'opened', id: 1 });
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]?.[0]).toContain(CHAIN);
  });

  it('posts opened, each response, then ended when the connection ends on its own', async () => {
    const fakeConnection = createFakeConnection();
    const { handle, watch } = createFakeHandle(() => Promise.resolve(fakeConnection.connection));
    const { request, events } = await startHost(handle);

    request({ type: 'connect', id: 1, genesisHash: CHAIN });
    await fakeConnection.reading;
    await fakeConnection.respond('{"a":1}');
    await fakeConnection.end();

    expect(events()).toEqual([
      { type: 'ready', genesisHashes: [CHAIN] },
      { type: 'opened', id: 1 },
      { type: 'response', id: 1, raw: '{"a":1}' },
      { type: 'ended', id: 1 },
    ]);
    expect(handle.lifecycle).toHaveBeenCalledTimes(1);
    expect(handle.lifecycle).toHaveBeenCalledWith(CHAIN);
    expect(watch.watch.close).toHaveBeenCalledTimes(1);
  });

  it('sends what arrived before the connection opened, in order', async () => {
    const fakeConnection = createFakeConnection();
    const connectCalled = deferred<void>();
    const connecting = deferred<FakeConnection>();
    const { handle } = createFakeHandle(() => {
      connectCalled.resolve();

      return connecting.promise;
    });
    const { request } = await startHost(handle);

    request({ type: 'connect', id: 1, genesisHash: CHAIN });
    await connectCalled.promise;
    request({ type: 'send', id: 1, raw: 'x' });
    request({ type: 'send', id: 1, raw: 'y' });
    expect(fakeConnection.connection.send).toHaveBeenCalledTimes(0);

    connecting.resolve(fakeConnection.connection);
    await fakeConnection.reading;
    expect(fakeConnection.connection.send.mock.calls).toEqual([['x'], ['y']]);

    request({ type: 'send', id: 1, raw: 'z' });
    expect(fakeConnection.connection.send.mock.calls).toEqual([['x'], ['y'], ['z']]);
  });

  it('posts failed with the message when connect is refused, and opens no watch', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { handle } = createFakeHandle(() => Promise.reject(new Error('connection cap')));
    const { request, events, posted } = await startHost(handle);

    request({ type: 'connect', id: 1, genesisHash: CHAIN });
    await posted('failed');

    expect(events()).toEqual([
      { type: 'ready', genesisHashes: [CHAIN] },
      { type: 'failed', id: 1, message: 'connection cap' },
    ]);
    expect(handle.lifecycle).toHaveBeenCalledTimes(0);
  });

  it('posts failed and closes the watch once when a read rejects', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const fakeConnection = createFakeConnection();
    const { handle, watch } = createFakeHandle(() => Promise.resolve(fakeConnection.connection));
    const { request, events } = await startHost(handle);

    request({ type: 'connect', id: 1, genesisHash: CHAIN });
    await fakeConnection.reading;
    await fakeConnection.fail(new Error('transport died'));

    expect(events()).toEqual([
      { type: 'ready', genesisHashes: [CHAIN] },
      { type: 'opened', id: 1 },
      { type: 'failed', id: 1, message: 'transport died' },
    ]);
    expect(watch.watch.close).toHaveBeenCalledTimes(1);
  });

  it('closes a connection that resolves after its close, and posts nothing for it', async () => {
    const fakeConnection = createFakeConnection();
    const connectCalled = deferred<void>();
    const connecting = deferred<FakeConnection>();
    const { handle } = createFakeHandle(() => {
      connectCalled.resolve();

      return connecting.promise;
    });
    const { request, events } = await startHost(handle);

    request({ type: 'connect', id: 1, genesisHash: CHAIN });
    await connectCalled.promise;
    request({ type: 'close', id: 1 });
    connecting.resolve(fakeConnection.connection);
    await fakeConnection.closed;

    expect(fakeConnection.connection.close).toHaveBeenCalledTimes(1);
    expect(events()).toEqual([{ type: 'ready', genesisHashes: [CHAIN] }]);
    expect(handle.lifecycle).toHaveBeenCalledTimes(0);
  });

  it('closes the connection and the watch once on close, and posts no ended', async () => {
    const fakeConnection = createFakeConnection();
    const { handle, watch } = createFakeHandle(() => Promise.resolve(fakeConnection.connection));
    const { request, events } = await startHost(handle);

    request({ type: 'connect', id: 1, genesisHash: CHAIN });
    await fakeConnection.reading;
    request({ type: 'close', id: 1 });
    await fakeConnection.settled();

    expect(fakeConnection.connection.close).toHaveBeenCalledTimes(1);
    expect(watch.watch.close).toHaveBeenCalledTimes(1);
    expect(events()).toEqual([
      { type: 'ready', genesisHashes: [CHAIN] },
      { type: 'opened', id: 1 },
    ]);
  });

  it('ignores a send or close for an unknown id', async () => {
    const { handle } = createFakeHandle(() => Promise.reject(new Error('unused')));
    const { request, scope } = await startHost(handle);
    scope.postMessage.mockClear();

    expect(() => request({ type: 'send', id: 9, raw: 'x' })).not.toThrow();
    expect(() => request({ type: 'close', id: 9 })).not.toThrow();

    expect(scope.postMessage).toHaveBeenCalledTimes(0);
  });

  it('posts each lifecycle a watch reports', async () => {
    const fakeConnection = createFakeConnection();
    const { handle, watch } = createFakeHandle(() => Promise.resolve(fakeConnection.connection));
    const { request, events } = await startHost(handle);

    request({ type: 'connect', id: 1, genesisHash: CHAIN });
    await fakeConnection.reading;
    await watch.emit(lifecycleAt(5));

    expect(events()).toContainEqual({ type: 'lifecycle', genesisHash: CHAIN, lifecycle: lifecycleAt(5) });

    await fakeConnection.end();
    expect(watch.watch.close).toHaveBeenCalledTimes(1);

    await watch.emit(undefined);
    expect(events().at(-1)).toEqual({ type: 'lifecycle', genesisHash: CHAIN, lifecycle: null });
  });

  it('saves only the chains that are connected and that the stack supports', async () => {
    const toChain = createFakeConnection();
    const toOtherChain = createFakeConnection();
    const { handle } = createFakeHandle(chain => Promise.resolve(chain === CHAIN ? toChain.connection : toOtherChain.connection));
    const saved = deferred<void>();
    handle.saveDatabase.mockImplementation(() => {
      saved.resolve();

      return Promise.resolve(true);
    });
    const { request } = await startHost(handle, { genesisHashes: [CHAIN] });

    // The unsupported chain connects first, so it is already passed over by the time
    // the supported one is saved.
    request({ type: 'connect', id: 1, genesisHash: OTHER_CHAIN });
    await toOtherChain.reading;
    request({ type: 'connect', id: 2, genesisHash: CHAIN });
    await toChain.reading;

    request({ type: 'save' });
    await saved.promise;

    expect(handle.saveDatabase.mock.calls).toEqual([[CHAIN]]);
  });

  it('goes on to the next chain when one snapshot fails', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const toChain = createFakeConnection();
    const toOtherChain = createFakeConnection();
    const { handle } = createFakeHandle(chain => Promise.resolve(chain === CHAIN ? toChain.connection : toOtherChain.connection));
    const savedOther = deferred<void>();
    handle.saveDatabase.mockImplementation(chain => {
      if (chain === CHAIN) return Promise.reject(new Error('snapshot failed'));

      savedOther.resolve();

      return Promise.resolve(true);
    });
    const { request } = await startHost(handle, { genesisHashes: [CHAIN, OTHER_CHAIN] });

    request({ type: 'connect', id: 1, genesisHash: CHAIN });
    await toChain.reading;
    request({ type: 'connect', id: 2, genesisHash: OTHER_CHAIN });
    await toOtherChain.reading;

    request({ type: 'save' });
    await savedOther.promise;

    expect(handle.saveDatabase.mock.calls).toEqual([[CHAIN], [OTHER_CHAIN]]);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]?.[0]).toContain(CHAIN);
  });
});
