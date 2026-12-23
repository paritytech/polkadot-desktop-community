import { type WireProvider } from '@parity/truapi';
import { type IpcMessageEvent, type WebviewTag } from 'electron';

type Params = {
  webview: WebviewTag;
};

/**
 * A `WireProvider` over an Electron webview, handed to `pipeProviders` as the
 * product end of the wire.
 *
 * Every page the webview loads runs the guest preload (`main/sandbox/guest-preload.ts`),
 * which publishes `__HOST_API_TRANSPORT__` and asks for its channel with `host:connect`.
 * The answer is one end of a new `MessageChannel`, posted with the token the preload sent,
 * so the preload can tell it from any other message the page receives.
 *
 * The provider outlives a page: a reload asks again and gets a fresh channel. It ends only
 * with `dispose`. A failed load is not an end, because the next page asks for itself.
 */
export function createWebviewProvider({ webview }: Params): WireProvider {
  let disposed = false;
  let port: MessagePort | null = null;
  const subscribers = new Set<(message: Uint8Array) => void>();
  // Frames the core sends before the first page has asked for its channel.
  const waiting: Uint8Array[] = [];

  function onFrame(event: MessageEvent) {
    // Frames only. The guest can post anything; a non-`Uint8Array` is not ours.
    if (!(event.data instanceof Uint8Array)) return;

    for (const subscriber of subscribers) {
      subscriber(event.data);
    }
  }

  function closePort() {
    port?.removeEventListener('message', onFrame);
    port?.close();
    port = null;
  }

  function onIpcMessage(event: IpcMessageEvent) {
    if (event.channel !== 'host:connect') return;

    closePort();

    const { port1, port2 } = new MessageChannel();
    port = port1;
    port.addEventListener('message', onFrame);
    port.start();

    // `contentWindow` is absent from Electron's `WebviewTag` type but present at
    // runtime once the guest document exists, and only a running document can ask.
    const guest: Nullable<Window> = Reflect.get(webview, 'contentWindow');
    guest?.postMessage({ __hostConnect: event.args[0] }, '*', [port2]);

    for (const message of waiting.splice(0)) port1.postMessage(message, [message.buffer]);
  }

  webview.addEventListener('ipc-message', onIpcMessage);

  return {
    postMessage(message) {
      if (disposed) return;

      if (port) port.postMessage(message, [message.buffer]);
      else waiting.push(message);
    },
    subscribe(callback) {
      subscribers.add(callback);

      return () => {
        subscribers.delete(callback);
      };
    },
    dispose() {
      disposed = true;
      subscribers.clear();
      waiting.length = 0;
      // The webview outlives this provider (a re-pipe builds a new one over the same
      // element), so a disposed provider must not answer the next page.
      webview.removeEventListener('ipc-message', onIpcMessage);
      closePort();
    },
  };
}
