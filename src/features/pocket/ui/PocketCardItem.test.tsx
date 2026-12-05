// @vitest-environment happy-dom

import { type ButtonProps } from '@parity/truapi';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NEVER, Observable, Subject, of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { toast } from '@/shared/components';
import { TranslationProvider } from '@/shared/translation';
import {
  type PersistedProduct,
  type PocketCardEntry,
  type PocketFaceKey,
  type WorkerExecutable,
  pocketUseCase,
  productsResource,
} from '@/domains/product';
// eslint-disable-next-line boundaries/dependencies -- only to drive the read with `instead`; the barrel exports the hook, not the resource
import { pocketFaceResource } from '@/domains/product/pocket/resource';
import { truapiRuntimeUseCase } from '@/aggregates/truapi-runtime';
// eslint-disable-next-line boundaries/dependencies -- the renderer worker doubles live beside the widget spec that owns them; no barrel exposes test doubles
import { OnScreenObserver, createProvider, registerInstance } from '@/widgets/ProductRenderedBody/mocks/productWorker';
import { type RendererTreeNode } from '@/widgets/RendererTree';

import { PocketCardItem } from './PocketCardItem';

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

// The spinner is an aria-hidden svg with no name, so it is found as the turning svg in the rail, the card's last column.
const railSpinner = (title: string) =>
  screen.getByRole('group', { name: title }).querySelector(':scope > :last-child svg.animate-spin');

function renderCard(cardId: string, readOnly?: boolean) {
  return render(
    <TranslationProvider locale="en">
      <PocketCardItem entry={entryOf(cardId)} readOnly={readOnly} />
    </TranslationProvider>,
  );
}

type KeptFaces = { faces: RendererTreeNode[]; complete: boolean; unsubscribed: boolean };

let keptFaces = new Map<string, KeptFaces>();

const keyOf = ({ productId, cardId, side }: PocketFaceKey) => JSON.stringify([productId, cardId, side]);

const loyaltyFront: PocketFaceKey = { productId: 'game.dot', cardId: 'loyalty', side: 'front' };

function setUp() {
  const fake = createProvider();
  registerInstance('game.dot', fake.provider);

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
  keptFaces = new Map();
  vi.spyOn(pocketUseCase, 'keepFaces').mockImplementation((key, faces) => {
    const record: KeptFaces = { faces: [], complete: false, unsubscribed: false };
    keptFaces.set(keyOf(key), record);
    faces.subscribe({
      next: face => record.faces.push(face),
      complete: () => {
        record.complete = true;
      },
    });

    return new Observable<void>(() => () => {
      record.unsubscribed = true;
    });
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('PocketCardItem', () => {
  it('names the card by its title without drawing the title', async () => {
    const { provider } = setUp();
    renderCard('loyalty');

    await waitFor(() => expect(provider.render).toHaveBeenCalled());
    expect(await screen.findByRole('group', { name: 'Loyalty' })).toBeInTheDocument();
    expect(screen.queryByText('Loyalty')).toBeNull();
    expect(screen.queryByText('This card could not be drawn')).toBeNull();
  });

  it('shows a spinner in the rail while the face is pending and none once it is drawn', async () => {
    const { provider, latest } = setUp();
    renderCard('loyalty');

    await waitFor(() => expect(provider.render).toHaveBeenCalled());
    // A plain turning circle, not the Polkadot petal mark, which is the app's own loading screen.
    expect(railSpinner('Loyalty')).toHaveClass('animate-spin');

    act(() => latest().sink.onUpdate(text('Ten stamps')));

    await screen.findByText('Ten stamps');
    expect(railSpinner('Loyalty')).toBeNull();
  });

  it('shows no spinner in the rail once the face fails, and keeps its failure text and Try again', async () => {
    const { provider, latest } = setUp();
    renderCard('loyalty');

    await waitFor(() => expect(provider.render).toHaveBeenCalled());
    act(() => latest().sink.onError?.(new Error('render failed')));

    expect(await screen.findByText('This card could not be drawn')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
    expect(railSpinner('Loyalty')).toBeNull();
  });

  it('shows a spinner in the rail, and none inside the frame, while its product loads', async () => {
    setUp();
    productsResource.instead(() => NEVER);
    const { container } = renderCard('loyalty');

    await screen.findByRole('group', { name: 'loyalty' });
    expect(railSpinner('loyalty')).not.toBeNull();
    const frameSvgs = [...container.querySelectorAll('svg')].filter(svg => !svg.closest('button'));
    expect(frameSvgs).toEqual([railSpinner('loyalty')]);
  });

  it('starts the turned side as pending', async () => {
    const { provider, latest } = setUp();
    renderCard('ticket');

    await waitFor(() => expect(provider.render).toHaveBeenCalledTimes(1));
    act(() => latest().sink.onUpdate(text('Front stamps')));
    await screen.findByText('Front stamps');
    expect(railSpinner('Ticket')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Turn card' }));

    await waitFor(() => expect(provider.render).toHaveBeenCalledTimes(2));
    expect(railSpinner('Ticket')).not.toBeNull();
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
    expect(screen.getByRole('group', { name: 'Loyalty' })).toBeInTheDocument();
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

  it('shows the kept face while the live face has not drawn', async () => {
    const { provider } = setUp();
    pocketFaceResource.instead(() => of(text('Kept stamps')));
    renderCard('loyalty');

    expect(await screen.findByText('Kept stamps')).toBeInTheDocument();
    await waitFor(() => expect(provider.render).toHaveBeenCalled());
    expect(screen.getByRole('group', { name: 'Loyalty' })).toBeInTheDocument();
    expect(railSpinner('Loyalty')).not.toBeNull();
  });

  it('replaces the kept face with the live face', async () => {
    const { provider, latest } = setUp();
    pocketFaceResource.instead(() => of(text('Kept stamps')));
    renderCard('loyalty');

    await screen.findByText('Kept stamps');
    await waitFor(() => expect(provider.render).toHaveBeenCalled());
    act(() => latest().sink.onUpdate(text('Ten stamps')));

    expect(await screen.findByText('Ten stamps')).toBeInTheDocument();
    expect(screen.queryByText('Kept stamps')).toBeNull();
  });

  it('keeps the kept face after a failure and draws again from the corner retry', async () => {
    const { provider, latest } = setUp();
    pocketFaceResource.instead(() => of(text('Kept stamps')));
    renderCard('loyalty');

    await screen.findByText('Kept stamps');
    await waitFor(() => expect(provider.render).toHaveBeenCalled());
    act(() => latest().sink.onError?.(new Error('render failed')));

    expect(screen.getByText('Kept stamps')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));

    await waitFor(() => expect(provider.render).toHaveBeenCalledTimes(2));
  });

  it('keeps each drawn face', async () => {
    const { provider, latest } = setUp();
    renderCard('loyalty');

    await waitFor(() => expect(provider.render).toHaveBeenCalled());
    act(() => latest().sink.onUpdate(text('Ten stamps')));
    await screen.findByText('Ten stamps');

    expect(keptFaces.get(keyOf(loyaltyFront))?.faces).toEqual([text('Ten stamps')]);
  });

  it('completes the faces and keeps their write subscribed when the face unmounts', async () => {
    const { provider, latest } = setUp();
    const { unmount } = renderCard('loyalty');

    await waitFor(() => expect(provider.render).toHaveBeenCalled());
    act(() => latest().sink.onUpdate(text('Ten stamps')));
    await screen.findByText('Ten stamps');
    unmount();

    expect(keptFaces.get(keyOf(loyaltyFront))?.complete).toBe(true);
    expect(keptFaces.get(keyOf(loyaltyFront))?.unsubscribed).toBe(false);
  });

  it("shows the back's own kept face after turning", async () => {
    const { provider } = setUp();
    pocketFaceResource.instead(({ side }) => of(text(side === 'front' ? 'Kept front' : 'Kept back')));
    renderCard('ticket');

    await screen.findByText('Kept front');
    await waitFor(() => expect(provider.render).toHaveBeenCalledTimes(1));
    fireEvent.click(screen.getByRole('button', { name: 'Turn card' }));

    expect(await screen.findByText('Kept back')).toBeInTheDocument();
    expect(screen.queryByText('Kept front')).toBeNull();
  });

  it('shows the rail spinner when the kept face cannot be read', async () => {
    const { provider } = setUp();
    pocketFaceResource.instead(() => throwError(() => new Error('db')));
    renderCard('loyalty');

    await waitFor(() => expect(provider.render).toHaveBeenCalled());
    expect(await screen.findByRole('group', { name: 'Loyalty' })).toBeInTheDocument();
    expect(railSpinner('Loyalty')).not.toBeNull();
  });

  it('ignores a press inside the kept face', async () => {
    const { provider } = setUp();
    pocketFaceResource.instead(() => of(button({ text: 'Redeem', clickAction: 'redeem' })));
    renderCard('loyalty');

    fireEvent.click(await screen.findByRole('button', { name: 'Redeem' }));

    expect(provider.publishRendererAction).not.toHaveBeenCalled();
  });

  it('offers Turn only for a card that declares a back', async () => {
    setUp();
    renderCard('loyalty');
    renderCard('ticket');

    await screen.findByRole('group', { name: 'Ticket' });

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

    expect(await screen.findByRole('group', { name: 'loyalty' })).toBeInTheDocument();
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

  it('draws the kept face while its product is still loading', async () => {
    const { provider } = setUp();
    productsResource.instead(() => NEVER);
    pocketFaceResource.instead(() => of(text('Kept stamps')));
    renderCard('loyalty');

    expect(await screen.findByText('Kept stamps')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
    expect(provider.render).not.toHaveBeenCalled();
  });

  it('hands the kept face over to the live face once its product loads', async () => {
    const { provider, latest } = setUp();
    const products = new Subject<PersistedProduct[]>();
    productsResource.instead(() => products);
    pocketFaceResource.instead(() => of(text('Kept stamps')));
    renderCard('loyalty');

    await screen.findByText('Kept stamps');
    act(() => products.next([product]));

    await waitFor(() => expect(provider.render).toHaveBeenCalled());
    expect(screen.getByText('Kept stamps')).toBeInTheDocument();
    act(() => latest().sink.onUpdate(text('Ten stamps')));

    expect(await screen.findByText('Ten stamps')).toBeInTheDocument();
    expect(screen.queryByText('Kept stamps')).toBeNull();
  });

  it('draws the kept face when its product read fails', async () => {
    setUp();
    productsResource.instead(() => throwError(() => new Error('db')));
    pocketFaceResource.instead(() => of(text('Kept stamps')));
    renderCard('loyalty');

    expect(await screen.findByText('Kept stamps')).toBeInTheDocument();
    expect(screen.queryByText('This card could not be loaded')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
  });

  it('says a card its product no longer declares is unavailable even with a kept face', async () => {
    setUp();
    pocketFaceResource.instead(() => of(text('Kept stamps')));
    renderCard('gone');

    expect(await screen.findByText('This card is no longer available')).toBeInTheDocument();
    expect(screen.queryByText('Kept stamps')).toBeNull();
  });

  it("keeps the product's placeholder when the kept face cannot be read", async () => {
    setUp();
    productsResource.instead(() => throwError(() => new Error('db')));
    pocketFaceResource.instead(() => throwError(() => new Error('db')));
    renderCard('loyalty');

    expect(await screen.findByText('This card could not be loaded')).toBeInTheDocument();
  });

  it('keeps the rail spinner while its product loads and the kept face cannot be read', async () => {
    const { provider } = setUp();
    productsResource.instead(() => NEVER);
    const readKeptFace = vi.fn(() => throwError(() => new Error('db')));
    pocketFaceResource.instead(readKeptFace);
    renderCard('loyalty');

    await waitFor(() => expect(readKeptFace).toHaveBeenCalled());
    expect(railSpinner('loyalty')).not.toBeNull();
    expect(screen.queryByText('Kept stamps')).toBeNull();
    expect(screen.queryByText('This card could not be loaded')).toBeNull();
    expect(screen.queryByText('This card is no longer available')).toBeNull();
    expect(provider.render).not.toHaveBeenCalled();
  });

  it('draws the live face in Berlin Night, inside a Berlin Night card', async () => {
    const { provider, latest } = setUp();
    renderCard('loyalty');

    await waitFor(() => expect(provider.render).toHaveBeenCalled());
    act(() => latest().sink.onUpdate(text('Ten stamps')));

    const tree = (await screen.findByText('Ten stamps')).closest('[data-ds-theme="berlin-night"]');
    expect(tree).not.toBeNull();
    expect(tree?.parentElement?.closest('[data-ds-theme="berlin-night"]')).not.toBeNull();
  });

  it('draws the kept face in Berlin Night, inside a Berlin Night card', async () => {
    setUp();
    pocketFaceResource.instead(() => of(text('Kept stamps')));
    renderCard('loyalty');

    const tree = (await screen.findByText('Kept stamps')).closest('[data-ds-theme="berlin-night"]');
    expect(tree).not.toBeNull();
    expect(tree?.parentElement?.closest('[data-ds-theme="berlin-night"]')).not.toBeNull();
  });

  it('removes the card after the confirmation', async () => {
    setUp();
    const removeCard = vi.spyOn(pocketUseCase, 'removeCard').mockResolvedValue();
    renderCard('loyalty');
    await screen.findByRole('group', { name: 'Loyalty' });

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
    await screen.findByRole('group', { name: 'Loyalty' });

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
    await screen.findByRole('group', { name: 'Loyalty' });

    fireEvent.click(screen.getByRole('button', { name: 'Remove card' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(await screen.findByRole('button', { name: 'Remove card' })).toBeInTheDocument();
    expect(screen.queryByText('Remove from Pocket?')).toBeNull();
    expect(removeCard).not.toHaveBeenCalled();
  });

  it("stacks the product's icon, Turn and Remove in the card's rail", async () => {
    const { provider, latest } = setUp();
    renderCard('ticket');

    await waitFor(() => expect(provider.render).toHaveBeenCalled());
    act(() => latest().sink.onUpdate(text('Front stamps')));
    await screen.findByText('Front stamps');

    const card = screen.getByRole('group', { name: 'Ticket' });
    expect(
      within(card)
        .getAllByRole('button')
        .map(element => element.getAttribute('aria-label')),
    ).toEqual(['Game', 'Turn card', 'Remove card']);
  });

  it("names the product and its address in the icon's tooltip", async () => {
    const { provider, latest } = setUp();
    renderCard('loyalty');

    await waitFor(() => expect(provider.render).toHaveBeenCalled());
    act(() => latest().sink.onUpdate(text('Ten stamps')));
    await screen.findByText('Ten stamps');

    await userEvent.setup().tab();

    const tooltip = await screen.findByRole('tooltip');
    expect(document.querySelector('[data-side]')).toHaveAttribute('data-side', 'right');
    expect(tooltip).toHaveTextContent('Game');
    expect(tooltip).toHaveTextContent('game.dot');
  });

  it('draws no rail when read-only: no icon, no Turn, no Remove and no spinner', async () => {
    const { provider } = setUp();
    renderCard('ticket', true);

    await waitFor(() => expect(provider.render).toHaveBeenCalled());

    const card = screen.getByRole('group', { name: 'Ticket' });
    expect(within(card).queryAllByRole('button')).toEqual([]);
    expect(card.querySelector('svg.animate-spin')).toBeNull();
  });

  it('lets the live face of a read-only card take no focus', async () => {
    const { provider, latest } = setUp();
    renderCard('loyalty', true);

    await waitFor(() => expect(provider.render).toHaveBeenCalled());
    act(() => latest().sink.onUpdate(button({ text: 'Redeem', clickAction: 'redeem' })));

    const redeem = await screen.findByRole('button', { name: 'Redeem' });
    act(() => redeem.focus());
    expect(redeem).not.toHaveFocus();
  });

  it('lets the live face of a card that is not read-only take focus', async () => {
    const { provider, latest } = setUp();
    renderCard('loyalty');

    await waitFor(() => expect(provider.render).toHaveBeenCalled());
    act(() => latest().sink.onUpdate(button({ text: 'Redeem', clickAction: 'redeem' })));

    const redeem = await screen.findByRole('button', { name: 'Redeem' });
    act(() => redeem.focus());
    expect(redeem).toHaveFocus();
  });

  it('lets the kept face of a read-only card take no focus', async () => {
    setUp();
    pocketFaceResource.instead(() => of(button({ text: 'Redeem', clickAction: 'redeem' })));
    renderCard('loyalty', true);

    const redeem = await screen.findByRole('button', { name: 'Redeem' });
    act(() => redeem.focus());
    expect(redeem).not.toHaveFocus();
  });

  it('lets the kept face of a card that is not read-only take focus', async () => {
    setUp();
    pocketFaceResource.instead(() => of(button({ text: 'Redeem', clickAction: 'redeem' })));
    renderCard('loyalty');

    const redeem = await screen.findByRole('button', { name: 'Redeem' });
    act(() => redeem.focus());
    expect(redeem).toHaveFocus();
  });
});
