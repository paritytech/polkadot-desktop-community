// @vitest-environment happy-dom

import {
  type ButtonProps,
  type HostRendererActionSubscribeItem,
  type ProductRendererRenderRequest,
  type RenderContext,
  type TextFieldProps,
} from '@parity/truapi';
import { type RenderSink } from '@parity/truapi-host';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';

import { type ProductWorkerInstance } from '@/domains/product';
import { productWorkerRegistry } from '@/aggregates/product-workers';
import { truapiRuntimeUseCase } from '@/aggregates/truapi-runtime';
import { type RendererTreeNode } from '@/widgets/RendererTree';

import { ProductRenderedBody } from './ProductRenderedBody';

// Spied in place rather than mocked: `acquireWorker` awaits a runtime that no test
// here boots, so without a double every call would hang on `whenRuntimeReady`.
const acquire = vi.spyOn(truapiRuntimeUseCase, 'acquireWorker').mockResolvedValue(undefined);
const release = vi.spyOn(truapiRuntimeUseCase, 'releaseWorker').mockResolvedValue(undefined);

// happy-dom's IntersectionObserver never reports, so `RendererTree` would never see its
// element on screen and no subscription would open. This one reports every observed
// element as visible the moment it is observed.
class OnScreenObserver {
  private readonly callback: IntersectionObserverCallback;

  constructor(callback: IntersectionObserverCallback) {
    this.callback = callback;
  }

  observe(target: Element) {
    this.callback([{ target, isIntersecting: true } as IntersectionObserverEntry], this as unknown as IntersectionObserver);
  }

  unobserve() {}

  disconnect() {}
}

const context: RenderContext = { tag: 'ChatMessage', value: { roomId: 'room-1', messageId: 'm-1', messageType: 'poll' } };
const payload = new Uint8Array([1, 2]);
const emptyPayload = new Uint8Array();

const textTree = (content: string): RendererTreeNode => ({ tag: 'String', value: { text: content } });

const text = (content: string): RendererTreeNode => ({
  tag: 'Text',
  value: { modifiers: [], props: {}, children: [textTree(content)] },
});

const button = (props: ButtonProps): RendererTreeNode => ({
  tag: 'Button',
  value: { modifiers: [], props, children: [] },
});

const textField = (props: TextFieldProps): RendererTreeNode => ({
  tag: 'TextField',
  value: { modifiers: [], props },
});

function createProvider() {
  let captured: Nullable<RenderSink> = null;
  const dispose = vi.fn();
  const provider = {
    render: vi.fn((_request: ProductRendererRenderRequest, sink: RenderSink) => {
      captured = sink;

      return dispose;
    }),
    publishRendererAction: vi.fn<(item: HostRendererActionSubscribeItem) => Promise<void>>().mockResolvedValue(undefined),
  };

  const sink = (): RenderSink => {
    if (!captured) throw new Error('render was never called');

    return captured;
  };

  return { provider, dispose, sink };
}

function registerInstance(provider: Partial<ProductWorkerInstance['coreProvider']>): void {
  productWorkerRegistry.register({
    productId: 'demo.dot',
    contenthash: 'cid-1',
    sandbox: {} as ProductWorkerInstance['sandbox'],
    coreProvider: provider as ProductWorkerInstance['coreProvider'],
    disposed: false,
    dispose: vi.fn(),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal('IntersectionObserver', OnScreenObserver);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('ProductRenderedBody', () => {
  it('holds the worker while mounted', () => {
    const { unmount } = render(<ProductRenderedBody productId="demo.dot" context={context} payload={payload} />);

    expect(acquire).toHaveBeenCalledWith('demo.dot');
    expect(release).not.toHaveBeenCalled();

    unmount();

    expect(release).toHaveBeenCalledExactlyOnceWith('demo.dot');
  });

  it('asks the product to draw the body and shows its tree', () => {
    const { provider, sink } = createProvider();
    registerInstance(provider);

    render(<ProductRenderedBody productId="demo.dot" context={context} payload={payload} />);

    expect(provider.render).toHaveBeenCalledWith(
      { context, payload: '0x0102' },
      expect.objectContaining({ onUpdate: expect.any(Function), onError: expect.any(Function) }),
    );

    act(() => sink().onUpdate(text('hello')));

    expect(screen.getByText('hello')).toBeInTheDocument();
  });

  it('asks for an empty payload as 0x', () => {
    const { provider } = createProvider();
    registerInstance(provider);

    render(<ProductRenderedBody productId="demo.dot" context={context} payload={emptyPayload} />);

    expect(provider.render.mock.calls[0]?.[0]).toEqual({ context, payload: '0x' });
  });

  it('draws once the worker registers after mount', async () => {
    const { provider } = createProvider();

    render(<ProductRenderedBody productId="demo.dot" context={context} payload={payload} />);
    expect(provider.render).not.toHaveBeenCalled();

    act(() => registerInstance(provider));

    await waitFor(() => expect(provider.render).toHaveBeenCalled());
  });

  it('publishes a button press under the same context', () => {
    const { provider, sink } = createProvider();
    registerInstance(provider);
    render(<ProductRenderedBody productId="demo.dot" context={context} payload={payload} />);

    act(() => sink().onUpdate(button({ text: 'Vote', clickAction: 'vote' })));
    fireEvent.click(screen.getByRole('button', { name: 'Vote' }));

    expect(provider.publishRendererAction).toHaveBeenCalledWith({ context, actionId: 'vote', payload: '0x' });
  });

  it('publishes a text field value as its UTF-8 bytes', () => {
    const { provider, sink } = createProvider();
    registerInstance(provider);
    render(<ProductRenderedBody productId="demo.dot" context={context} payload={payload} />);

    act(() => sink().onUpdate(textField({ text: '', label: 'Amount', valueChangeAction: 'amount' })));
    fireEvent.change(screen.getByLabelText('Amount'), { target: { value: 'hi' } });

    expect(provider.publishRendererAction).toHaveBeenCalledWith({ context, actionId: 'amount', payload: '0x6869' });
  });

  it('takes a failed render off screen', () => {
    const { provider, sink } = createProvider();
    registerInstance(provider);
    render(<ProductRenderedBody productId="demo.dot" context={context} payload={payload} />);

    act(() => sink().onUpdate(text('hello')));
    act(() => sink().onError?.(new Error('render failed')));

    expect(screen.queryByText('hello')).toBeNull();
  });

  it("reports the body's render status", () => {
    const onStatusChange = vi.fn();
    const { provider, sink } = createProvider();
    registerInstance(provider);
    render(<ProductRenderedBody productId="demo.dot" context={context} payload={payload} onStatusChange={onStatusChange} />);

    act(() => sink().onUpdate(text('hi')));
    expect(onStatusChange).toHaveBeenLastCalledWith('drawn');

    act(() => sink().onError?.(new Error('render failed')));
    expect(onStatusChange).toHaveBeenLastCalledWith('failed');
  });

  it('draws nothing without a worker', () => {
    const { container } = render(<ProductRenderedBody productId="demo.dot" context={context} payload={payload} />);

    expect(acquire).toHaveBeenCalledWith('demo.dot');
    expect(container.textContent).toBe('');
  });

  it('draws nothing on a runtime without a core channel', () => {
    registerInstance({});

    const { container } = render(<ProductRenderedBody productId="demo.dot" context={context} payload={payload} />);

    expect(container.textContent).toBe('');
  });

  it('warns when an action is not delivered', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    onTestFinished(() => warn.mockRestore());
    const { provider, sink } = createProvider();
    provider.publishRendererAction.mockRejectedValue(new Error('not delivered'));
    registerInstance(provider);
    render(<ProductRenderedBody productId="demo.dot" context={context} payload={payload} />);

    act(() => sink().onUpdate(button({ text: 'Vote', clickAction: 'vote' })));
    fireEvent.click(screen.getByRole('button', { name: 'Vote' }));

    await waitFor(() =>
      expect(warn).toHaveBeenCalledWith(
        '[product-rendered-body] renderer action was not delivered',
        expect.objectContaining({ productId: 'demo.dot', actionId: 'vote' }),
      ),
    );
  });

  it('disposes the render on unmount', () => {
    const { provider, dispose } = createProvider();
    registerInstance(provider);
    const { unmount } = render(<ProductRenderedBody productId="demo.dot" context={context} payload={payload} />);

    unmount();

    expect(dispose).toHaveBeenCalledTimes(1);
  });
});
