import { type WireProvider } from '@parity/truapi';
import { type QuickJSAsyncContext, type QuickJSHandle } from 'quickjs-emscripten';
import { newQuickJSAsyncWASMModule } from 'quickjs-emscripten';

import { injectAbortController } from './globals/AbortController';
import { injectBlob } from './globals/Blob';
import { injectDOMGeneric } from './globals/DOMGeneric';
import { injectFormData } from './globals/FormData';
import { injectTextDecoder } from './globals/TextDecoder';
import { injectTextEncoder } from './globals/TextEncoder';
import { injectConsole } from './globals/console';
import { injectCrypto } from './globals/crypto';
import { type SubtleResolver } from './globals/cryptoSubtle';
import { injectCryptoSubtle } from './globals/cryptoSubtle';
import { type FetchResolver } from './globals/fetch';
import { injectFetch } from './globals/fetch';
import { injectHostTransport } from './globals/hostTransport';
import { injectIntervals, injectQueueMicrotask, injectTimeouts } from './globals/timers';
import { type Logger, createLogger } from './logger';
import { type ModuleId, type ModuleResolver } from './moduleLoader';
import { createModuleLoader } from './moduleLoader';

export type Sandbox = {
  provider: WireProvider;
  // `name` identifies the entrypoint module so its relative imports can resolve
  // against it. Required when `resolveModule` is configured; ignored otherwise.
  run: (code: string | Uint8Array, options?: { name?: ModuleId }) => Promise<void>;
  dispose: VoidFunction;
};

export type SandboxOptions = {
  // Host hook for `fetch()` inside the sandbox. If omitted, `fetch` is not injected.
  fetchResolver?: FetchResolver;
  // Maximum request body size for fetch(), in bytes. Defaults to 100 MiB.
  fetchMaxBodyBytes?: number;
  // Host hook for `crypto.subtle.*` inside the sandbox. If omitted, `crypto.subtle`
  // is not injected (only `crypto.getRandomValues` is available).
  subtleResolver?: SubtleResolver;
  // Host hook returning ES module source on demand. When provided, worker code
  // may use `import` / `export` and dynamic `import()`. When omitted, `import`
  // declarations fail at load time.
  resolveModule?: ModuleResolver;
};

class QuickJsSandbox implements Sandbox {
  private readonly logger: Logger;
  private readonly vm: QuickJSAsyncContext;
  private readonly toUint8ArrayFn: QuickJSHandle;
  private readonly disposeHostTransport: VoidFunction;
  private readonly disposeTimers: VoidFunction;
  private readonly options: SandboxOptions;
  private disposed = false;

  readonly productId: string;
  readonly provider: WireProvider;

  constructor(productId: string, vm: QuickJSAsyncContext, options: SandboxOptions = {}) {
    this.logger = createLogger(productId);
    this.productId = productId;
    this.vm = vm;
    this.options = options;

    const helperResult = vm.evalCode('(buf) => new Uint8Array(buf)');
    if (helperResult.error) {
      const msg = vm.dump(helperResult.error);
      helperResult.error.dispose();
      throw new Error(`Sandbox setup error: ${JSON.stringify(msg)}`);
    }
    this.toUint8ArrayFn = helperResult.value;

    const hostTransport = injectHostTransport(vm, this.toUint8ArrayFn, this.logger);
    this.provider = hostTransport.provider;
    this.disposeHostTransport = hostTransport.dispose;

    this.disposeTimers = this.injectGlobals();
  }

  private injectGlobals(): VoidFunction {
    const { vm } = this;

    if (this.options.resolveModule) {
      const { moduleLoader, moduleNormalizer } = createModuleLoader({
        resolver: this.options.resolveModule,
        logger: this.logger,
        isDisposed: () => this.disposed,
      });
      vm.runtime.setModuleLoader(moduleLoader, moduleNormalizer);
    }

    vm.setProp(vm.global, '__HOST_WEBVIEW_MARK__', vm.true);

    // `top` and `window` are aliased to globalThis so product code that performs
    // browser-environment checks (e.g. `window === self`) succeeds. They must be
    // non-writable / non-configurable so sandbox code cannot reassign them or
    // delete them to swap in a malicious global.
    const aliasResult = vm.evalCode(
      `Object.defineProperty(globalThis, 'top', { value: globalThis, writable: false, configurable: false, enumerable: true });
       Object.defineProperty(globalThis, 'window', { value: globalThis, writable: false, configurable: false, enumerable: true });`,
    );
    if (aliasResult.error) {
      const msg = vm.dump(aliasResult.error);
      aliasResult.error.dispose();
      throw new Error(`Failed to alias top/window: ${JSON.stringify(msg)}`);
    }
    aliasResult.value.dispose();

    injectConsole(vm, this.logger);
    injectTextEncoder(vm, this.toUint8ArrayFn);
    injectTextDecoder(vm);
    const disposeCrypto = injectCrypto(vm);
    injectDOMGeneric(vm);
    injectAbortController(vm);
    injectBlob(vm);
    injectFormData(vm);
    const disposeQueueMicrotask = injectQueueMicrotask(vm);
    const disposeIntervals = injectIntervals(vm);
    const disposeTimeouts = injectTimeouts(vm);
    const disposeFetch = this.options.fetchResolver
      ? injectFetch(vm, this.toUint8ArrayFn, this.options.fetchResolver, {
          maxBodyBytes: this.options.fetchMaxBodyBytes,
        })
      : () => undefined;
    const disposeSubtle = this.options.subtleResolver
      ? injectCryptoSubtle(vm, this.toUint8ArrayFn, this.options.subtleResolver)
      : () => undefined;

    // Hide Blob.__getBytes from sandbox code now that fetch (the only intended
    // consumer) has captured it into a closure. Without this, sandbox code
    // could call `Blob.__getBytes(b)` and mutate the underlying byte array,
    // breaking the immutable-Blob invariant.
    const cleanupResult = vm.evalCode('delete Blob.__getBytes;');
    if (cleanupResult.error) cleanupResult.error.dispose();
    else cleanupResult.value.dispose();

    return () => {
      disposeTimeouts();
      disposeIntervals();
      disposeQueueMicrotask();
      disposeFetch();
      disposeSubtle();
      disposeCrypto();
    };
  }

  async run(code: string | Uint8Array, options: { name?: ModuleId } = {}): Promise<void> {
    const { vm } = this;
    const str = typeof code === 'string' ? code : new TextDecoder().decode(code);

    if (this.options.resolveModule && options.name == null) {
      throw new Error('Sandbox.run: { name } is required when resolveModule is configured');
    }
    const filename = options.name ?? `${this.productId ?? 'unknown_product'}/worker.js`;

    // evalCodeAsync (not evalCode) so the async module loader can await the
    // host `resolveModule` hook while QuickJS resolves the import graph.
    const result = await vm.evalCodeAsync(str, filename, {
      type: 'module',
      strict: true,
    });

    if (result.error) {
      const message = vm.dump(result.error);
      result.error.dispose();
      throw new Error(`Sandbox error: ${JSON.stringify(message)}`);
    }

    // If the evaluated code returned a Promise (e.g. an async IIFE), register
    // fulfillment + rejection handlers before flushing microtasks so rejections
    // surface as thrown errors rather than being silently swallowed.

    let response: Promise<void> | undefined = undefined;

    const thenHandle = vm.getProp(result.value, 'then');
    if (vm.typeof(thenHandle) === 'function') {
      response = new Promise<void>((resolve, reject) => {
        const onFulfilled = vm.newFunction('__then', () => {
          resolve();
        });
        const onRejected = vm.newFunction('__catch', errorHandle => {
          reject(new Error(`Sandbox error: ${JSON.stringify(vm.dump(errorHandle))}`));
        });
        const chained = vm.callFunction(thenHandle, result.value, onFulfilled, onRejected);
        onFulfilled.dispose();
        onRejected.dispose();
        if (chained.error) chained.error.dispose();
        else chained.value.dispose();
      });
    }

    thenHandle.dispose();
    result.value.dispose();

    this.flushJobs();

    if (response) {
      await response;
    }
  }

  private flushJobs(): void {
    const result = this.vm.runtime.executePendingJobs(-1);
    if (result.error) {
      this.logger.error('[Sandbox] job error:', this.vm.dump(result.error));
      result.error.dispose();
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;

    const { vm } = this;

    // Timer cleanup must run before vm.dispose so host intervals don't keep
    // ticking against a freed VM.
    try {
      this.disposeTimers();
    } catch (e) {
      this.logger.warn('[Sandbox] disposeTimers failed', e);
    }

    try {
      this.disposeHostTransport();
    } catch (e) {
      this.logger.warn('[Sandbox] disposeHostTransport failed', e);
    }

    try {
      this.toUint8ArrayFn.dispose();
    } catch (e) {
      this.logger.warn('[Sandbox] toUint8ArrayFn.dispose failed', e);
    }

    // `vm.dispose()` ends in `JS_FreeRuntime`, which asserts
    // `list_empty(&rt->gc_obj_list)`. Real product code (event listeners,
    // in-flight async chains, captured closures) almost always leaves objects
    // in the GC list, so the assertion fires and the QuickJS WASM module
    // aborts. We isolate each sandbox in its own WASM instance (see
    // `createSandbox`), so the abort kills only this sandbox's instance — the
    // host JS GC then reclaims it. Wrap in try/catch so the abort doesn't
    // bubble out of dispose().
    try {
      vm.runtime.executePendingJobs(-1);
      vm.dispose();
    } catch (e) {
      this.logger.warn('[Sandbox] vm.dispose aborted; instance abandoned', e);
    }
  }
}

// Belt-and-suspenders: if a Sandbox wrapper is GC'd without explicit dispose,
// free the underlying WASM context. The held value must close over `vm` ONLY
// (not the wrapper) — otherwise the registry's strong heldValue ref would
// keep the wrapper alive and the finalizer would never fire. Host-side
// QuickJSHandle wrappers are pure JS and reclaimed by ordinary GC.
const __sandboxFinalizer = new FinalizationRegistry<() => void>(free => free());

export async function createSandbox(productId: string, options: SandboxOptions = {}): Promise<Sandbox> {
  // One WASM instance per sandbox to contain abort blast radius — see
  // QuickJsSandbox.dispose() for why JS_FreeRuntime can abort.
  //
  // The Asyncify-built async module is used (rather than the smaller sync one)
  // so the ES module loader can await the host `resolveModule` hook. All other
  // globals operate on the QuickJSContext superclass API and are unaffected.
  const QuickJS = await newQuickJSAsyncWASMModule();
  const vm = QuickJS.newContext();
  const sandbox = new QuickJsSandbox(productId, vm, options);
  __sandboxFinalizer.register(
    sandbox,
    () => {
      try {
        vm.runtime.executePendingJobs(-1);
        vm.dispose();
      } catch {
        /* already disposed or aborted; finalizer must not throw */
      }
    },
    sandbox,
  );
  return sandbox;
}
