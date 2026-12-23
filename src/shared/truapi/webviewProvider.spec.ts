import { type WebviewTag } from 'electron';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { createWebviewProvider } from './webviewProvider';

function createFakeWebview() {
  const listeners = new Map<string, Set<(event: unknown) => void>>();
  const postMessage = vi.fn<(message: unknown, origin: string, ports: MessagePort[]) => void>();

  const webview = {
    addEventListener(event: string, handler: (event: unknown) => void) {
      listeners.set(event, (listeners.get(event) ?? new Set()).add(handler));
    },
    removeEventListener(event: string, handler: (event: unknown) => void) {
      listeners.get(event)?.delete(handler);
    },
    contentWindow: { postMessage },
  };

  function emit(event: string, payload: unknown) {
    for (const handler of listeners.get(event) ?? []) handler(payload);
  }

  return {
    // A minimal stand-in; the provider touches only these members of the webview.
    // eslint-disable-next-line @typescript-eslint/consistent-type-assertions -- test double for Electron's WebviewTag, which has no constructible form
    webview: webview as unknown as WebviewTag,
    postMessage,
    emit,
    // What the guest preload does when a page starts. Returns the port the page gets.
    connectPage(token: string) {
      emit('ipc-message', { channel: 'host:connect', args: [token] });
      const port = postMessage.mock.lastCall?.[2][0];
      if (!port) throw new Error('The page got no port');

      return port;
    },
  };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('createWebviewProvider', () => {
  it('answers a page with a port and the token it sent', () => {
    const fake = createFakeWebview();
    createWebviewProvider({ webview: fake.webview });

    const port = fake.connectPage('token-1');

    expect(fake.postMessage).toHaveBeenCalledExactlyOnceWith({ __hostConnect: 'token-1' }, '*', [port]);
  });

  // Node starts a port as soon as it gets a `message` listener and a browser does not, so only the call itself shows it.
  it('starts its own end of the channel and leaves the other to the page', () => {
    const start = vi.spyOn(MessagePort.prototype, 'start');
    const fake = createFakeWebview();
    createWebviewProvider({ webview: fake.webview });

    const port = fake.connectPage('token-1');

    expect(start).toHaveBeenCalledOnce();
    expect(start.mock.contexts[0]).not.toBe(port);
  });

  it('ignores the other messages of the guest preload', () => {
    const fake = createFakeWebview();
    createWebviewProvider({ webview: fake.webview });

    fake.emit('ipc-message', { channel: 'host:wheel', args: [{ deltaX: 1 }] });

    expect(fake.postMessage).not.toHaveBeenCalled();
  });

  it('carries frames both ways and drops anything that is not a frame', async () => {
    const fake = createFakeWebview();
    const provider = createWebviewProvider({ webview: fake.webview });
    const onHostFrame = vi.fn();
    const onPageFrame = vi.fn();
    provider.subscribe(onHostFrame);

    const port = fake.connectPage('token-1');
    port.onmessage = event => onPageFrame(event.data);
    port.postMessage('not a frame');
    port.postMessage(new Uint8Array([1]));
    provider.postMessage(new Uint8Array([2]));

    await vi.waitFor(() => expect(onHostFrame).toHaveBeenCalledExactlyOnceWith(new Uint8Array([1])));
    await vi.waitFor(() => expect(onPageFrame).toHaveBeenCalledExactlyOnceWith(new Uint8Array([2])));
  });

  it('holds the frames sent before the first page asks', async () => {
    const fake = createFakeWebview();
    const provider = createWebviewProvider({ webview: fake.webview });
    provider.postMessage(new Uint8Array([3]));

    const onPageFrame = vi.fn();
    fake.connectPage('token-1').onmessage = event => onPageFrame(event.data);

    await vi.waitFor(() => expect(onPageFrame).toHaveBeenCalledExactlyOnceWith(new Uint8Array([3])));
  });

  it('moves to a fresh port when the page reloads', async () => {
    const fake = createFakeWebview();
    const provider = createWebviewProvider({ webview: fake.webview });
    const onOldPageFrame = vi.fn();
    const onNewPageFrame = vi.fn();
    const onOldPortClose = vi.fn();
    const oldPort = fake.connectPage('token-1');
    oldPort.onmessage = event => onOldPageFrame(event.data);
    oldPort.addEventListener('close', onOldPortClose);
    fake.connectPage('token-2').onmessage = event => onNewPageFrame(event.data);

    provider.postMessage(new Uint8Array([4]));

    await vi.waitFor(() => expect(onNewPageFrame).toHaveBeenCalledExactlyOnceWith(new Uint8Array([4])));
    await vi.waitFor(() => expect(onOldPortClose).toHaveBeenCalledOnce());
    expect(onOldPageFrame).not.toHaveBeenCalled();
  });

  // One broken iframe in a healthy page fires this event too.
  it('keeps the channel when a load fails', async () => {
    const fake = createFakeWebview();
    const provider = createWebviewProvider({ webview: fake.webview });
    const onPageFrame = vi.fn();
    fake.connectPage('token-1').onmessage = event => onPageFrame(event.data);

    fake.emit('did-fail-load', { errorDescription: 'ERR_FAILED', isMainFrame: false });
    provider.postMessage(new Uint8Array([5]));

    await vi.waitFor(() => expect(onPageFrame).toHaveBeenCalledExactlyOnceWith(new Uint8Array([5])));
  });

  it('closes the port and answers no page after dispose', async () => {
    const fake = createFakeWebview();
    const provider = createWebviewProvider({ webview: fake.webview });
    const port = fake.connectPage('token-1');
    const onPortClose = vi.fn();
    port.addEventListener('close', onPortClose);
    port.start();

    provider.dispose();
    fake.emit('ipc-message', { channel: 'host:connect', args: ['token-2'] });

    await vi.waitFor(() => expect(onPortClose).toHaveBeenCalledOnce());
    expect(fake.postMessage).toHaveBeenCalledOnce();
  });
});
