import { type ConnectionStatus, type HostTransport } from '@parity/truapi/sandbox';

type GuestTransport = {
  transport: HostTransport;
  // Takes the page's one port to the host. The transport is closed for good once that port closes.
  attach: (port: MessagePort) => void;
};

// The product page's end of the host channel. It never reconnects: the shell keeps one channel per page, and a reloaded
// page runs a new preload with a new transport.
export function createGuestTransport(): GuestTransport {
  let port: MessagePort | null = null;
  let closeReason: Error | null = null;
  let status: ConnectionStatus = 'connecting';
  let receive: ((frame: Uint8Array) => void) | null = null;
  let reset: ((error: Error) => void) | null = null;
  const statusListeners = new Set<(status: ConnectionStatus) => void>();

  let resolveAttached: VoidFunction;
  const attached = new Promise<void>(resolve => {
    resolveAttached = resolve;
  });

  function setStatus(next: ConnectionStatus) {
    status = next;
    for (const listener of [...statusListeners]) listener(next);
  }

  function onClose() {
    port = null;
    closeReason = new Error('The host closed the connection');
    // The reset goes first: a status listener is product code, and if it throws, the calls in flight must still end.
    reset?.(closeReason);
    setStatus('disconnected');
  }

  return {
    transport: {
      postMessage(frame) {
        if (!port) {
          reset?.(closeReason ?? new Error('The host connection is not open yet'));

          return;
        }

        port.postMessage(frame);
      },
      subscribe(callback) {
        receive = callback;
        // A port holds its messages until it starts, so frames sent before the product subscribed are not lost.
        port?.start();

        return () => {
          if (receive === callback) receive = null;
        };
      },
      subscribeReset(callback) {
        reset = callback;

        return () => {
          if (reset === callback) reset = null;
        };
      },
      prepare() {
        return closeReason ? Promise.reject(closeReason) : attached;
      },
      subscribeConnectionStatus(callback) {
        statusListeners.add(callback);
        callback(status);

        return () => {
          statusListeners.delete(callback);
        };
      },
    },
    attach(next) {
      port = next;
      port.addEventListener('message', event => receive?.(event.data));
      port.addEventListener('close', onClose);
      if (receive) port.start();

      resolveAttached();
      setStatus('connected');
    },
  };
}

// Hears the shell's answer to `host:connect`. Only the shell knows the page's token.
export function createConnectListener(token: string, attach: GuestTransport['attach']) {
  return (event: MessageEvent) => {
    const answeredToken: unknown = event.data?.__hostConnect;
    if (answeredToken === undefined) return;

    // The page hears the same event after this listener. It must not get hold of the port.
    event.stopImmediatePropagation();

    const [port] = event.ports;
    if (answeredToken === token && port) attach(port);
    // An answer meant for the page before this one, or a forged one.
    else port?.close();
  };
}
