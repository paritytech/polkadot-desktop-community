import { type WireProvider } from '@parity/truapi';
import { type QuickJSContext, type QuickJSHandle } from 'quickjs-emscripten';

import { extractBytesFromVm, sendBytesToVm } from '../buffers';
import { type Logger } from '../logger';

// The `HostTransport` of `@parity/truapi/sandbox`. The channel lives as long as the VM, so a call can always be sent, the
// status never leaves `connected` and nothing is ever reset. Evaluates to a function that takes the host's `postMessage`
// and returns the one that hands a frame to the product.
const SOURCE = `(postMessage) => {
  let receive = null;

  Object.defineProperty(globalThis, '__HOST_API_TRANSPORT__', {
    value: Object.freeze({
      postMessage,
      subscribe(callback) {
        receive = callback;
        return () => {
          if (receive === callback) receive = null;
        };
      },
      subscribeReset: () => () => {},
      prepare: () => Promise.resolve(),
      subscribeConnectionStatus(callback) {
        callback('connected');
        return () => {};
      },
    }),
    writable: false, configurable: false, enumerable: true,
  });

  return frame => {
    receive?.(frame);
  };
}`;

type InjectedHostTransport = {
  // The host's end of the worker's wire.
  provider: WireProvider;
  dispose: VoidFunction;
};

export function injectHostTransport(vm: QuickJSContext, toUint8ArrayFn: QuickJSHandle, logger: Logger): InjectedHostTransport {
  let disposed = false;
  const subscribers = new Set<(message: Uint8Array) => void>();

  const postMessageFn = vm.newFunction('postMessage', frameHandle => {
    try {
      const frame = extractBytesFromVm(vm, frameHandle);
      for (const subscriber of subscribers) {
        subscriber(frame);
      }
    } catch (e) {
      logger.error('[Sandbox] host transport: failed to read a frame', e);
    }
  });

  const factoryHandle = vm.unwrapResult(vm.evalCode(SOURCE));
  const deliverHandle = vm.unwrapResult(vm.callFunction(factoryHandle, vm.undefined, postMessageFn));
  factoryHandle.dispose();
  postMessageFn.dispose();

  function deliver(frame: Uint8Array) {
    if (disposed) return;

    let frameHandle: QuickJSHandle;
    try {
      frameHandle = sendBytesToVm(vm, toUint8ArrayFn, frame);
    } catch (e) {
      logger.error('[Sandbox] host transport: failed to send a frame to the VM', e);

      return;
    }

    const result = vm.callFunction(deliverHandle, vm.undefined, frameHandle);
    frameHandle.dispose();
    if (result.error) {
      logger.error('[Sandbox] host transport: the product failed on a frame', vm.dump(result.error));
      result.error.dispose();
    } else {
      result.value.dispose();
    }

    const jobResult = vm.runtime.executePendingJobs(-1);
    if (jobResult.error) {
      logger.error('[Sandbox] job error after a host frame:', vm.dump(jobResult.error));
      jobResult.error.dispose();
    }
  }

  return {
    provider: {
      postMessage: deliver,
      subscribe(callback) {
        subscribers.add(callback);

        return () => {
          subscribers.delete(callback);
        };
      },
      dispose: () => undefined,
    },
    dispose() {
      disposed = true;
      subscribers.clear();
      deliverHandle.dispose();
    },
  };
}
