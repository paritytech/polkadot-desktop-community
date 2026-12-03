// @vitest-environment happy-dom

import { type ButtonProps, type HostRendererActionSubscribeItem, type ProductRendererRenderRequest } from '@parity/truapi';
import { type RenderSink } from '@parity/truapi-host';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { NEVER, of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { toast } from '@/shared/components';
import { TranslationProvider } from '@/shared/translation';
import {
  type PersistedProduct,
  type PocketCardEntry,
  type ProductWorkerInstance,
  type WorkerExecutable,
  pocketUseCase,
  productsResource,
} from '@/domains/product';
import { productWorkerRegistry } from '@/aggregates/product-workers';
import { truapiRuntimeUseCase } from '@/aggregates/truapi-runtime';
import { type RendererTreeNode } from '@/widgets/RendererTree';

import { PocketCardItem } from './PocketCardItem';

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

const worker: WorkerExecutable = {
  kind: 'worker',
  identifier: 'worker.game.dot',
  contenthash: '0xworker',
  appVersion: [1, 0, 0],
  entrypoint: 'index.js',
  includes: { chat: false, pocket: true },
  pocket: {
    cards: [
      { id: 'loyalty', title: 'Loyalty', preview: 'l.json' },
      { id: 'ticket', title: 'Ticket', preview: 't.json', back: 'b.json' },
    ],
  },
};

const product: PersistedProduct = {
  baseName: 'game.dot',
  displayName: 'Game',
  description: '',
  icon: { cid: '', format: 'png' },
  executables: { worker },
  pinned: false,
  createdAt: 1000,
  updatedAt: 1000,
};

const entryOf = (cardId: string): PocketCardEntry => ({ productId: 'game.dot', cardId, addedAt: 1 });

const text = (content: string): RendererTreeNode => ({
  tag: 'Text',
  value: { modifiers: [], props: {}, children: [{ tag: 'String', value: { text: content } }] },
});

const button = (props: ButtonProps): RendererTreeNode => ({
  tag: 'Button',
  value: { modifiers: [], props, children: [] },
});

type Request = { request: ProductRendererRenderRequest; sink: RenderSink; dispose: ReturnType<typeof vi.fn> };

function createProvider() {
  const requests: Request[] = [];
  const provider = {
    render: vi.fn((request: ProductRendererRenderRequest, sink: RenderSink) => {
      const dispose = vi.fn();
      requests.push({ request, sink, dispose });

      return dispose;
    }),
    publishRendererAction: vi.fn<(item: HostRendererActionSubscribeItem) => Promise<void>>().mockResolvedValue(undefined),
  };

  const latest = (): Request => {
    const last = requests.at(-1);
    if (!last) throw new Error('render was never called');

    return last;
  };

  return { provider, requests, latest };
}

function registerInstance(provider: Partial<ProductWorkerInstance['coreProvider']>): void {
  productWorkerRegistry.register({
    productId: 'game.dot',
    contenthash: 'cid-1',
    sandbox: {} as ProductWorkerInstance['sandbox'],
    coreProvider: provider as ProductWorkerInstance['coreProvider'],
    disposed: false,
    dispose: vi.fn(),
  });
}

function renderCard(cardId: string) {
  render(
    <TranslationProvider locale="en">
      <PocketCardItem entry={entryOf(cardId)} />
    </TranslationProvider>,
  );
}

function setUp() {
  const fake = createProvider();
  registerInstance(fake.provider);

  return fake;
}

beforeEach(() => {
  vi.stubGlobal('IntersectionObserver', OnScreenObserver);
  // Spied in place rather than mocked: `acquireWorker` awaits a runtime that no test
  // here boots, so without a double every call would hang on `whenRuntimeReady`.
  vi.spyOn(truapiRuntimeUseCase, 'acquireWorker').mockResolvedValue(undefined);
  vi.spyOn(truapiRuntimeUseCase, 'releaseWorker').mockResolvedValue(undefined);
  vi.spyOn(toast, 'error');
  productsResource.instead(() => of([product]));
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('PocketCardItem', () => {
  it('keeps the placeholder while the face has not drawn', async () => {
    const { provider } = setUp();
    renderCard('loyalty');

    await waitFor(() => expect(provider.render).toHaveBeenCalled());
    expect(await screen.findAllByText('Loyalty')).toHaveLength(2);
    expect(screen.queryByText('This card could not be drawn')).toBeNull();
  });

  it('draws the front on the PocketCard context with an empty payload', async () => {
    const { provider, latest } = setUp();
    renderCard('loyalty');

    await waitFor(() => expect(provider.render).toHaveBeenCalled());
    expect(provider.render.mock.calls[0]?.[0]).toEqual({
      context: { tag: 'PocketCard', value: { cardId: 'loyalty' } },
      payload: '0x',
    });

    act(() => latest().sink.onUpdate(text('Ten stamps')));

    expect(await screen.findByText('Ten stamps')).toBeInTheDocument();
    expect(screen.getAllByText('Loyalty')).toHaveLength(1);
  });

  it('shows the failure and draws again on Try again', async () => {
    const { provider, latest } = setUp();
    renderCard('loyalty');

    await waitFor(() => expect(provider.render).toHaveBeenCalled());
    act(() => latest().sink.onError?.(new Error('render failed')));

    expect(screen.getByText('This card could not be drawn')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));

    await waitFor(() => expect(provider.render).toHaveBeenCalledTimes(2));
    expect(screen.queryByText('This card could not be drawn')).toBeNull();
  });

  it('offers Turn only for a card that declares a back', async () => {
    setUp();
    renderCard('loyalty');
    renderCard('ticket');

    await screen.findAllByText('Ticket');

    expect(screen.getAllByRole('button', { name: 'Turn card' })).toHaveLength(1);
    expect(screen.getAllByRole('button', { name: 'Remove card' })).toHaveLength(2);
  });

  it('turns to the back and to the front again', async () => {
    const { provider, requests, latest } = setUp();
    renderCard('ticket');

    await waitFor(() => expect(provider.render).toHaveBeenCalledTimes(1));
    const front = latest();

    fireEvent.click(screen.getByRole('button', { name: 'Turn card' }));

    await waitFor(() => expect(provider.render).toHaveBeenCalledTimes(2));
    expect(front.dispose).toHaveBeenCalledTimes(1);
    expect(front.dispose.mock.invocationCallOrder[0]).toBeLessThan(provider.render.mock.invocationCallOrder[1] ?? 0);
    const back = latest();
    expect(back.request.context).toEqual({ tag: 'PocketCardBack', value: { cardId: 'ticket' } });

    fireEvent.click(screen.getByRole('button', { name: 'Turn card' }));

    await waitFor(() => expect(provider.render).toHaveBeenCalledTimes(3));
    expect(back.dispose).toHaveBeenCalledTimes(1);
    expect(latest().request.context).toEqual({ tag: 'PocketCard', value: { cardId: 'ticket' } });
    expect(requests).toHaveLength(3);
  });

  it("publishes a press on the back under the back's context", async () => {
    const { provider, latest } = setUp();
    renderCard('ticket');

    await waitFor(() => expect(provider.render).toHaveBeenCalledTimes(1));
    fireEvent.click(screen.getByRole('button', { name: 'Turn card' }));
    await waitFor(() => expect(provider.render).toHaveBeenCalledTimes(2));

    act(() => latest().sink.onUpdate(button({ text: 'Redeem', clickAction: 'redeem' })));
    fireEvent.click(screen.getByRole('button', { name: 'Redeem' }));

    expect(provider.publishRendererAction).toHaveBeenCalledWith({
      context: { tag: 'PocketCardBack', value: { cardId: 'ticket' } },
      actionId: 'redeem',
      payload: '0x',
    });
  });

  it('draws no face for a card its product no longer declares', async () => {
    const { provider } = setUp();
    renderCard('gone');

    expect(await screen.findByText('This card is no longer available')).toBeInTheDocument();
    expect(provider.render).not.toHaveBeenCalled();
  });

  it('draws no face and names the card by its id while its product is still loading', async () => {
    const { provider } = setUp();
    productsResource.instead(() => NEVER);
    renderCard('loyalty');

    expect(await screen.findByText('loyalty')).toBeInTheDocument();
    expect(screen.queryByText('This card is no longer available')).toBeNull();
    expect(screen.queryByText('This card could not be loaded')).toBeNull();
    expect(provider.render).not.toHaveBeenCalled();
  });

  it('says the card could not be loaded when its product read fails', async () => {
    const { provider } = setUp();
    productsResource.instead(() => throwError(() => new Error('db')));
    renderCard('loyalty');

    expect(await screen.findByText('This card could not be loaded')).toBeInTheDocument();
    expect(provider.render).not.toHaveBeenCalled();
  });

  it('removes the card after the confirmation', async () => {
    setUp();
    const removeCard = vi.spyOn(pocketUseCase, 'removeCard').mockResolvedValue();
    renderCard('loyalty');
    await screen.findAllByText('Loyalty');

    fireEvent.click(screen.getByRole('button', { name: 'Remove card' }));
    expect(screen.getByText('Remove from Pocket?')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));

    expect(removeCard).toHaveBeenCalledWith({ productId: 'game.dot', cardId: 'loyalty' });
    await waitFor(() => expect(screen.getByRole('button', { name: 'Remove' })).toBeDisabled());
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
  });

  it('keeps the card and says so when the removal fails', async () => {
    setUp();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(pocketUseCase, 'removeCard').mockRejectedValue(new Error('dexie'));
    renderCard('loyalty');
    await screen.findAllByText('Loyalty');

    fireEvent.click(screen.getByRole('button', { name: 'Remove card' }));
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith({ title: 'The card could not be removed. Try again.' }));
    expect(screen.getByRole('button', { name: 'Remove card' })).toBeInTheDocument();
    expect(warn).toHaveBeenCalledWith(
      '[pocket] remove failed',
      expect.objectContaining({ productId: 'game.dot', cardId: 'loyalty' }),
    );
  });

  it('keeps the card on Cancel', async () => {
    setUp();
    const removeCard = vi.spyOn(pocketUseCase, 'removeCard').mockResolvedValue();
    renderCard('loyalty');
    await screen.findAllByText('Loyalty');

    fireEvent.click(screen.getByRole('button', { name: 'Remove card' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(await screen.findByRole('button', { name: 'Remove card' })).toBeInTheDocument();
    expect(removeCard).not.toHaveBeenCalled();
  });
});
