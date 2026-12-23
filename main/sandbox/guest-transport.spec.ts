import { afterEach, describe, expect, it, vi } from 'vitest';

import { createConnectListener, createGuestTransport } from './guest-transport';

const openPorts: MessagePort[] = [];

function createChannel() {
  const { port1, port2 } = new MessageChannel();
  openPorts.push(port1, port2);

  return { host: port1, guest: port2 };
}

afterEach(() => {
  for (const port of openPorts.splice(0)) port.close();
});

const handshake = { trait: 0, method: 0, kind: 'request' } as const;

describe('createGuestTransport', () => {
  it('prepares a call only once the port is attached', async () => {
    const { transport, attach } = createGuestTransport();
    const onPrepared = vi.fn();
    const prepared = transport.prepare(handshake).then(onPrepared);

    await Promise.resolve();
    expect(onPrepared).not.toHaveBeenCalled();

    attach(createChannel().guest);
    await prepared;

    expect(onPrepared).toHaveBeenCalledOnce();
  });

  it('carries frames both ways', async () => {
    const { host, guest } = createChannel();
    const { transport, attach } = createGuestTransport();
    const onHostFrame = vi.fn();
    const onGuestFrame = vi.fn();
    host.onmessage = event => onHostFrame(event.data);
    transport.subscribe(onGuestFrame);
    attach(guest);

    transport.postMessage(new Uint8Array([1, 2]));
    host.postMessage(new Uint8Array([3, 4]));

    await vi.waitFor(() => expect(onHostFrame).toHaveBeenCalledWith(new Uint8Array([1, 2])));
    await vi.waitFor(() => expect(onGuestFrame).toHaveBeenCalledWith(new Uint8Array([3, 4])));
  });

  it('keeps a frame that arrives before the product subscribes', async () => {
    const { host, guest } = createChannel();
    const { transport, attach } = createGuestTransport();
    attach(guest);
    host.postMessage(new Uint8Array([5]));

    const onFrame = vi.fn();
    transport.subscribe(onFrame);

    await vi.waitFor(() => expect(onFrame).toHaveBeenCalledWith(new Uint8Array([5])));
  });

  // Node starts a port as soon as it gets a `message` listener and a browser does not, so only the call itself shows it.
  it('starts the port only once the product subscribes', () => {
    const { guest } = createChannel();
    const start = vi.spyOn(guest, 'start');
    const { transport, attach } = createGuestTransport();

    attach(guest);
    expect(start).not.toHaveBeenCalled();

    transport.subscribe(() => {});
    expect(start).toHaveBeenCalledOnce();
  });

  it('starts the port at once when the product subscribed before it arrived', () => {
    const { guest } = createChannel();
    const start = vi.spyOn(guest, 'start');
    const { transport, attach } = createGuestTransport();
    transport.subscribe(() => {});

    attach(guest);

    expect(start).toHaveBeenCalledOnce();
  });

  it('resets a call sent before the port arrives', () => {
    const { transport } = createGuestTransport();
    const onReset = vi.fn();
    transport.subscribeReset(onReset);

    transport.postMessage(new Uint8Array([1]));

    expect(onReset).toHaveBeenCalledExactlyOnceWith(new Error('The host connection is not open yet'));
  });

  it('reports connecting, connected and disconnected', async () => {
    const { host, guest } = createChannel();
    const { transport, attach } = createGuestTransport();
    const onStatus = vi.fn();
    transport.subscribeConnectionStatus(onStatus);
    transport.subscribe(() => {});
    attach(guest);
    host.close();

    await vi.waitFor(() => expect(onStatus.mock.calls).toEqual([['connecting'], ['connected'], ['disconnected']]));
  });

  it('resets the work in flight and rejects every later call once the host closes', async () => {
    const { host, guest } = createChannel();
    const { transport, attach } = createGuestTransport();
    const onReset = vi.fn();
    transport.subscribeReset(onReset);
    transport.subscribe(() => {});
    attach(guest);
    host.close();

    await vi.waitFor(() => expect(onReset).toHaveBeenCalledOnce());
    await expect(transport.prepare(handshake)).rejects.toThrow('The host closed the connection');

    transport.postMessage(new Uint8Array([1]));
    expect(onReset).toHaveBeenCalledTimes(2);
  });

  // A status listener is product code. If it throws, the reset must already have ended the calls in flight.
  it('resets before it reports the disconnect', async () => {
    const { host, guest } = createChannel();
    const { transport, attach } = createGuestTransport();
    const events: string[] = [];
    transport.subscribeReset(() => events.push('reset'));
    transport.subscribe(() => {});
    attach(guest);
    transport.subscribeConnectionStatus(status => events.push(status));
    host.close();

    await vi.waitFor(() => expect(events).toEqual(['connected', 'reset', 'disconnected']));
  });

  it('delivers to the latest subscriber only', async () => {
    const { host, guest } = createChannel();
    const { transport, attach } = createGuestTransport();
    const first = vi.fn();
    const second = vi.fn();
    const unsubscribeFirst = transport.subscribe(first);
    transport.subscribe(second);
    unsubscribeFirst();
    attach(guest);
    host.postMessage(new Uint8Array([6]));

    await vi.waitFor(() => expect(second).toHaveBeenCalledOnce());
    expect(first).not.toHaveBeenCalled();
  });
});

describe('createConnectListener', () => {
  function answer(data: unknown) {
    const { host, guest } = createChannel();
    const event = new MessageEvent('message', { data, ports: [guest] });
    const stop = vi.spyOn(event, 'stopImmediatePropagation');
    const onHostClose = vi.fn();
    host.addEventListener('close', onHostClose);
    host.start();

    return { event, guest, stop, onHostClose };
  }

  it('attaches the port that comes with its token and hides the message from the page', () => {
    const attach = vi.fn();
    const { event, guest, stop } = answer({ __hostConnect: 'token-1' });

    createConnectListener('token-1', attach)(event);

    expect(attach).toHaveBeenCalledExactlyOnceWith(guest);
    expect(stop).toHaveBeenCalledOnce();
  });

  it('closes the port of an answer with another token and hides it from the page', async () => {
    const attach = vi.fn();
    const { event, stop, onHostClose } = answer({ __hostConnect: 'token-of-the-page-before' });

    createConnectListener('token-1', attach)(event);

    expect(attach).not.toHaveBeenCalled();
    expect(stop).toHaveBeenCalledOnce();
    await vi.waitFor(() => expect(onHostClose).toHaveBeenCalledOnce());
  });

  it("leaves the product's own messages alone", () => {
    const attach = vi.fn();
    const { event, stop } = answer({ type: 'product message' });

    createConnectListener('token-1', attach)(event);

    expect(attach).not.toHaveBeenCalled();
    expect(stop).not.toHaveBeenCalled();
  });
});
