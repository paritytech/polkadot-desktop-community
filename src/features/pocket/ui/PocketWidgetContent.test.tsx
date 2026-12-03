// @vitest-environment happy-dom

import { render, screen } from '@testing-library/react';
import { NEVER, of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { TEST_IDS } from '@/shared/test-ids';
import { TranslationProvider } from '@/shared/translation';
import { type DashboardCard } from '@/domains/application';
import { type PersistedProduct, type PocketCardEntry, type WorkerExecutable, productsResource } from '@/domains/product';
// eslint-disable-next-line boundaries/dependencies -- only to drive the read with `instead`; the barrel exports the hook, not the resource
import { pocketCardsResource } from '@/domains/product/pocket/resource';
import { truapiRuntimeUseCase } from '@/aggregates/truapi-runtime';

import { PocketWidgetContent } from './PocketWidgetContent';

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

const card: DashboardCard = { i: 'native:pocket:widget', x: 0, y: 0, w: 1, h: 4, payload: { kind: 'native:pocket' } };

function renderWidget() {
  return render(
    <TranslationProvider locale="en">
      <PocketWidgetContent
        card={card}
        menuId="menu"
        isMenuOpen={false}
        width={1}
        height={4}
        onMenuOpenChange={() => {}}
        onResizeCard={() => {}}
        onRemoveCard={() => {}}
        onCleanupCards={() => {}}
      />
    </TranslationProvider>,
  );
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

describe('PocketWidgetContent', () => {
  it('lists every card of the collection', async () => {
    pocketCardsResource.instead(() => of([entryA, entryB]));
    renderWidget();

    await screen.findAllByText('Ticket');

    expect(screen.getAllByTestId(TEST_IDS.pocketCard)).toHaveLength(2);
  });

  it('shows the empty state for an empty collection', async () => {
    pocketCardsResource.instead(() => of([]));
    renderWidget();

    expect(await screen.findByText('Your Pocket is empty')).toBeInTheDocument();
  });

  it('shows an error with Try again when the collection cannot be read', async () => {
    pocketCardsResource.instead(() => throwError(() => new Error('db')));
    renderWidget();

    expect(await screen.findByText('Your Pocket could not be loaded')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });
  it('pulses while the collection is loading', () => {
    pocketCardsResource.instead(() => NEVER);
    const { container } = renderWidget();

    expect(container.querySelector('.animate-widget-pulse')).not.toBeNull();
  });

  it('stops pulsing once the collection is read', async () => {
    pocketCardsResource.instead(() => of([]));
    const { container } = renderWidget();

    await screen.findByText('Your Pocket is empty');

    expect(container.querySelector('.animate-widget-pulse')).toBeNull();
  });
});
