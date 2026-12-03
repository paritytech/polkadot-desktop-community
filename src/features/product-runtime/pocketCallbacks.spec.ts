import { asProductId } from '@parity/truapi';
import { err, ok } from 'neverthrow';
import { Subject } from 'rxjs';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { type PocketCardEntry, pocketUseCase } from '@/domains/product';

import { createPocketCallbacks } from './pocketCallbacks';

const product = { productId: asProductId('demo.dot'), executionKind: 'Worker' as const };

function entry(cardId: string): PocketCardEntry {
  return { productId: 'demo.dot', cardId, addedAt: 1 };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('createPocketCallbacks', () => {
  it("streams the product's cards, one item per list", async () => {
    const cards$ = new Subject<PocketCardEntry[]>();
    const watchMock = vi.spyOn(pocketUseCase, 'watchProductCards').mockReturnValue(cards$);

    const iterator = createPocketCallbacks().pocket.subscribePocketCards(product)[Symbol.asyncIterator]();

    cards$.next([entry('loyalty')]);
    await expect(iterator.next()).resolves.toEqual({
      value: ok({ cards: [{ cardId: 'loyalty', privileged: false }] }),
      done: false,
    });

    cards$.next([entry('loyalty'), entry('ticket')]);
    await expect(iterator.next()).resolves.toEqual({
      value: ok({
        cards: [
          { cardId: 'loyalty', privileged: false },
          { cardId: 'ticket', privileged: false },
        ],
      }),
      done: false,
    });

    expect(watchMock).toHaveBeenCalledWith('demo.dot');
    await iterator.return?.();
  });

  it('yields one error item and ends when the card stream fails', async () => {
    const cards$ = new Subject<PocketCardEntry[]>();
    vi.spyOn(pocketUseCase, 'watchProductCards').mockReturnValue(cards$);

    const iterator = createPocketCallbacks().pocket.subscribePocketCards(product)[Symbol.asyncIterator]();

    cards$.error(new Error('read failed'));

    await expect(iterator.next()).resolves.toEqual({ value: err({ reason: 'Error: read failed' }), done: false });
    await expect(iterator.next()).resolves.toEqual({ value: undefined, done: true });
  });

  it("removes the product's card", async () => {
    const removeMock = vi.spyOn(pocketUseCase, 'removeCard').mockResolvedValue(undefined);

    await createPocketCallbacks().pocket.removePocketCard(product, { cardId: 'loyalty' });

    expect(removeMock).toHaveBeenCalledWith({ productId: 'demo.dot', cardId: 'loyalty' });
  });

  it('rejects with Unknown when the removal fails', async () => {
    vi.spyOn(pocketUseCase, 'removeCard').mockRejectedValue(new Error('write failed'));

    await expect(createPocketCallbacks().pocket.removePocketCard(product, { cardId: 'loyalty' })).rejects.toEqual({
      tag: 'Unknown',
      value: { reason: 'Error: write failed' },
    });
  });
});
