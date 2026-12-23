// @vitest-environment node
import { createTransport } from '@parity/truapi';
import { build } from 'vite';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { type Sandbox, createSandbox } from './sandbox';

const sandboxes: Sandbox[] = [];

async function startSandbox() {
  const sandbox = await createSandbox('test.dot');
  sandboxes.push(sandbox);

  return sandbox;
}

// Runs product code that reports through frames, and returns what it reported.
async function runReporting(code: string) {
  const sandbox = await startSandbox();
  const reports: string[] = [];
  sandbox.provider.subscribe(frame => reports.push(new TextDecoder().decode(frame)));
  await sandbox.run(`
    const report = value => __HOST_API_TRANSPORT__.postMessage(new TextEncoder().encode(String(value)));
    ${code}
  `);

  return { sandbox, reports };
}

afterEach(() => {
  for (const sandbox of sandboxes.splice(0)) sandbox.dispose();
  vi.restoreAllMocks();
});

describe('createSandbox host transport', () => {
  it('publishes a locked transport and no port', async () => {
    const { reports } = await runReporting(`
      const transport = __HOST_API_TRANSPORT__;
      try { globalThis.__HOST_API_TRANSPORT__ = {}; } catch {}
      report(__HOST_API_TRANSPORT__ === transport);
      report(Object.isFrozen(transport));
      report(Object.getOwnPropertyDescriptor(globalThis, '__HOST_API_TRANSPORT__').configurable);
      report(typeof globalThis.__HOST_API_PORT__);
    `);

    expect(reports).toEqual(['true', 'true', 'false', 'undefined']);
  });

  it('is connected from the start', async () => {
    const { reports } = await runReporting(`
      __HOST_API_TRANSPORT__.subscribeConnectionStatus(report);
      __HOST_API_TRANSPORT__.prepare({ trait: 0, method: 0, kind: 'request' }).then(() => report('prepared'));
    `);

    expect(reports).toEqual(['connected', 'prepared']);
  });

  it('delivers host frames to the latest subscriber until it unsubscribes', async () => {
    const { sandbox, reports } = await runReporting(`
      __HOST_API_TRANSPORT__.subscribe(() => report('first'));
      const unsubscribe = __HOST_API_TRANSPORT__.subscribe(frame => {
        report('second ' + frame.join());
        unsubscribe();
      });
    `);

    sandbox.provider.postMessage(new Uint8Array([7, 8]));
    sandbox.provider.postMessage(new Uint8Array([9]));

    expect(reports).toEqual(['second 7,8']);
  });

  it('keeps the later subscriber when an earlier one unsubscribes', async () => {
    const { sandbox, reports } = await runReporting(`
      const unsubscribe = __HOST_API_TRANSPORT__.subscribe(() => report('first'));
      __HOST_API_TRANSPORT__.subscribe(() => report('second'));
      unsubscribe();
    `);

    sandbox.provider.postMessage(new Uint8Array([1]));

    expect(reports).toEqual(['second']);
  });

  it('runs the promise work a frame starts', async () => {
    const { sandbox, reports } = await runReporting(`
      __HOST_API_TRANSPORT__.subscribe(async frame => {
        await null;
        report('got ' + frame[0]);
      });
    `);

    sandbox.provider.postMessage(new Uint8Array([1]));

    expect(reports).toEqual(['got 1']);
  });

  it('survives a product that throws on a frame', async () => {
    const onError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { sandbox, reports } = await runReporting(`
      __HOST_API_TRANSPORT__.subscribe(frame => {
        if (frame[0] === 0) throw new Error('product bug');
        report('got ' + frame[0]);
      });
    `);

    sandbox.provider.postMessage(new Uint8Array([0]));
    sandbox.provider.postMessage(new Uint8Array([1]));

    expect(reports).toEqual(['got 1']);
    expect(onError).toHaveBeenCalledOnce();
  });

  it('delivers nothing after dispose', async () => {
    const { sandbox, reports } = await runReporting(`__HOST_API_TRANSPORT__.subscribe(() => report('late'));`);
    sandbox.dispose();
    const onError = vi.spyOn(console, 'error').mockImplementation(() => {});

    expect(() => sandbox.provider.postMessage(new Uint8Array([1]))).not.toThrow();
    expect(reports).toEqual([]);
    expect(onError).not.toHaveBeenCalled();
  });
});

describe('a product built on the TrUAPI SDK', () => {
  let product: string;

  beforeAll(async () => {
    const entry = 'virtual:product';
    const output = await build({
      configFile: false,
      logLevel: 'error',
      plugins: [
        {
          name: 'product',
          resolveId: id => (id === entry ? id : undefined),
          load: id =>
            id === entry
              ? `import { getClientSync } from '@parity/truapi/sandbox';
                 getClientSync().system.handshake().then(result => console.info('handshake', result.isOk()));`
              : undefined,
        },
      ],
      build: { write: false, rolldownOptions: { input: entry } },
    });
    const [bundle] = [output].flat();
    if (!bundle || !('output' in bundle)) throw new Error('The product did not build');
    product = bundle.output[0].code;
  });

  it('completes its handshake with the host', async () => {
    const onInfo = vi.spyOn(console, 'info').mockImplementation(() => {});
    const sandbox = await startSandbox();
    // The SDK's own transport answers a handshake request, which is all the core does with it.
    createTransport(sandbox.provider);

    await sandbox.run(product);

    await vi.waitFor(() => expect(onInfo.mock.calls.flat()).toEqual(expect.arrayContaining(['handshake', true])));
  });
});
