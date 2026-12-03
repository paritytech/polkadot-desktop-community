// @vitest-environment happy-dom

import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { NEVER, of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { TEST_IDS } from '@/shared/test-ids';
import { TranslationProvider } from '@/shared/translation';
import { type PersistedProduct, type PocketCardEntry, type WorkerExecutable, productsResource } from '@/domains/product';
// eslint-disable-next-line boundaries/dependencies -- only to drive the read with `instead`; the barrel exports the hook, not the resource
import { pocketCardsResource } from '@/domains/product/pocket/resource';
import { truapiRuntimeUseCase } from '@/aggregates/truapi-runtime';
import { pocketPopoverOpen, pocketPopoverTargetCard } from '../state/pocketPopover';

import { PocketPopover } from './PocketPopover';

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
      { id: 'ticket', title: 'Ticket', preview: 't.json' },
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

const entryA: PocketCardEntry = { productId: 'game.dot', cardId: 'loyalty', addedAt: 1 };
const entryB: PocketCardEntry = { productId: 'game.dot', cardId: 'ticket', addedAt: 2 };

function renderPopover() {
  render(
    <TranslationProvider locale="en">
      <PocketPopover>
        <button type="button">open</button>
      </PocketPopover>
    </TranslationProvider>,
  );
}

async function open() {
  renderPopover();
  fireEvent.click(screen.getByRole('button', { name: 'open' }));

  return screen.findByTestId(TEST_IDS.pocketPopover);
}

beforeEach(() => {
  // Spied in place rather than mocked: a card's face declares worker demand, and
  // `acquireWorker` awaits a runtime that no test here boots.
  vi.spyOn(truapiRuntimeUseCase, 'acquireWorker').mockResolvedValue(undefined);
  vi.spyOn(truapiRuntimeUseCase, 'releaseWorker').mockResolvedValue(undefined);
  productsResource.instead(() => of([product]));
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('PocketPopover', () => {
  it('opens from its trigger', async () => {
    const popover = await open();

    expect(within(popover).getByText('Pocket')).toBeInTheDocument();
  });

  it('opens when its state is set', async () => {
    renderPopover();

    act(() => {
      pocketPopoverOpen.set(true);
    });

    expect(await screen.findByTestId(TEST_IDS.pocketPopover)).toBeInTheDocument();
  });

  it('shows the empty state for an empty collection', async () => {
    await open();

    expect(await screen.findByText('Your Pocket is empty')).toBeInTheDocument();
    expect(screen.getByText('Cards you add from products show up here.')).toBeInTheDocument();
  });

  it('lists every card of the collection', async () => {
    pocketCardsResource.instead(() => of([entryA, entryB]));
    await open();

    await screen.findAllByText('Ticket');
    const cards = screen.getAllByTestId(TEST_IDS.pocketCard);

    expect(cards).toHaveLength(2);
    expect(within(cards[0]!).getAllByText('Loyalty').length).toBeGreaterThan(0);
    expect(within(cards[1]!).getAllByText('Ticket').length).toBeGreaterThan(0);
    expect(screen.queryByText('Your Pocket is empty')).toBeNull();
  });

  it('shows an error and reads again on Try again', async () => {
    pocketCardsResource.instead(() => throwError(() => new Error('db')));
    await open();

    expect(await screen.findByText('Your Pocket could not be loaded')).toBeInTheDocument();

    pocketCardsResource.instead(() => of([entryA]));
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));

    await screen.findAllByText('Loyalty');
    expect(screen.getAllByTestId(TEST_IDS.pocketCard)).toHaveLength(1);
    expect(screen.queryByText('Your Pocket could not be loaded')).toBeNull();
  });

  it('scrolls the target card into view and clears the target', async () => {
    const scrollIntoView = vi.spyOn(Element.prototype, 'scrollIntoView');
    pocketCardsResource.instead(() => of([entryA, entryB]));
    pocketPopoverTargetCard.set({ productId: 'game.dot', cardId: 'ticket' });
    await open();

    await screen.findAllByText('Ticket');
    const cards = screen.getAllByTestId(TEST_IDS.pocketCard);

    expect(scrollIntoView).toHaveBeenCalledOnce();
    expect(scrollIntoView).toHaveBeenCalledWith({ block: 'start' });
    expect(scrollIntoView.mock.contexts[0]).toContainElement(cards[1]!);
    expect(pocketPopoverTargetCard.get()).toBeNull();
  });

  it('scrolls to a target set while the popover is open', async () => {
    const scrollIntoView = vi.spyOn(Element.prototype, 'scrollIntoView');
    pocketCardsResource.instead(() => of([entryA, entryB]));
    await open();
    await screen.findAllByText('Ticket');

    act(() => {
      pocketPopoverTargetCard.set({ productId: entryB.productId, cardId: entryB.cardId });
    });

    expect(scrollIntoView).toHaveBeenCalledOnce();
    expect(scrollIntoView).toHaveBeenCalledWith({ block: 'start' });
    expect(pocketPopoverTargetCard.get()).toBeNull();
  });

  it('clears a target the collection does not hold, without scrolling', async () => {
    const scrollIntoView = vi.spyOn(Element.prototype, 'scrollIntoView');
    pocketCardsResource.instead(() => of([entryA]));
    pocketPopoverTargetCard.set({ productId: 'game.dot', cardId: 'gift' });
    await open();

    await screen.findAllByText('Loyalty');

    expect(pocketPopoverTargetCard.get()).toBeNull();
    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it('clears the target when the collection cannot be read, without scrolling', async () => {
    const scrollIntoView = vi.spyOn(Element.prototype, 'scrollIntoView');
    pocketCardsResource.instead(() => throwError(() => new Error('db')));
    pocketPopoverTargetCard.set({ productId: 'game.dot', cardId: 'ticket' });
    await open();

    await screen.findByText('Your Pocket could not be loaded');

    expect(pocketPopoverTargetCard.get()).toBeNull();
    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it('clears the target when the popover closes', async () => {
    pocketCardsResource.instead(() => NEVER);
    pocketPopoverTargetCard.set({ productId: 'game.dot', cardId: 'ticket' });
    await open();

    fireEvent.click(screen.getByRole('button', { name: 'open' }));

    await waitFor(() => expect(screen.queryByTestId(TEST_IDS.pocketPopover)).toBeNull());
    expect(pocketPopoverTargetCard.get()).toBeNull();
  });
});
