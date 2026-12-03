import 'fake-indexeddb/auto';

import { errAsync, okAsync } from 'neverthrow';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { dashboardLayoutDb } from '../dashboard-layout/repository';
import { readMainDashboard, saveMainDashboard } from '../dashboard-layout/resource';
import { type DashboardCard } from '../dashboard-layout/types';

import { cardsUseCase } from './cards';

const nativeCard = (id: string, x: number, y: number): DashboardCard => ({
  i: id,
  x,
  y,
  w: 1,
  h: 4,
  payload: { kind: `native:${id}` },
});
const widgetCard = (productId: string): DashboardCard => ({
  i: productId,
  x: 0,
  y: 0,
  w: 1,
  h: 4,
  payload: { kind: 'product:widget', productId },
});
const storedBoard = (cards: DashboardCard[], favorites: string[] = []) => okAsync({ cards, favorites });
const savedMain = () => vi.mocked(dashboardLayoutDb.saveMain).mock.calls[0]?.[0];
const savedCards = () => savedMain()?.board;

// The repository is a plain object, so its reads and writes are spied in place:
// nothing reaches Dexie, and the use case is the only real code on the path.
beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(dashboardLayoutDb, 'getMainStored').mockReturnValue(storedBoard([]));
  vi.spyOn(dashboardLayoutDb, 'saveMain').mockReturnValue(okAsync(undefined));
});

describe('seedDefaultMainLayout', () => {
  it('seeds the default board when no row exists yet', async () => {
    vi.mocked(dashboardLayoutDb.getMainStored).mockReturnValue(okAsync(null));

    const seeded = await cardsUseCase.seedDefaultMainLayout('browse.dot');

    expect(seeded).toBe(true);
    // Spelled out rather than compared against `dashboardLayoutService.defaultCards`:
    // asking the production helper for the expectation would pass whatever it returned.
    expect(dashboardLayoutDb.saveMain).toHaveBeenCalledWith({
      board: [
        {
          i: 'browse.dot',
          x: 0,
          y: 0,
          w: 1,
          h: 4,
          minH: 4,
          maxH: 8,
          resizeHandles: ['s'],
          payload: { kind: 'product:widget', productId: 'browse.dot' },
        },
      ],
      favorites: [],
    });
  });

  it('does not seed an emptied board', async () => {
    vi.mocked(dashboardLayoutDb.getMainStored).mockReturnValue(storedBoard([]));

    const seeded = await cardsUseCase.seedDefaultMainLayout('browse.dot');

    expect(seeded).toBe(false);
    expect(dashboardLayoutDb.saveMain).not.toHaveBeenCalled();
  });

  it('does not seed an emptied board stored in Dexie', async () => {
    vi.restoreAllMocks();
    await saveMainDashboard({ board: [], favorites: [] });

    const seeded = await cardsUseCase.seedDefaultMainLayout('browse.dot');

    expect(seeded).toBe(false);
    const main = await readMainDashboard();
    expect(main._unsafeUnwrap()).toEqual({ board: [], favorites: [] });
  });

  it('reads the stored favourites back from Dexie', async () => {
    vi.restoreAllMocks();
    await saveMainDashboard({ board: [], favorites: ['x'] });

    const main = await readMainDashboard();

    expect(main._unsafeUnwrap()).toEqual({ board: [], favorites: ['x'] });
  });

  it('returns false when the write fails', async () => {
    vi.mocked(dashboardLayoutDb.getMainStored).mockReturnValue(okAsync(null));
    vi.mocked(dashboardLayoutDb.saveMain).mockReturnValue(errAsync(new Error('db')));

    expect(await cardsUseCase.seedDefaultMainLayout('browse.dot')).toBe(false);
  });
});

describe('addCardToLayout', () => {
  it('places the card at the first free spot and saves the board', async () => {
    vi.mocked(dashboardLayoutDb.getMainStored).mockReturnValue(storedBoard([nativeCard('a', 0, 0), nativeCard('b', 1, 0)]));

    const result = await cardsUseCase.addCardToLayout(nativeCard('c', 0, 0));

    expect(result).toEqual({ ok: true });
    expect(dashboardLayoutDb.saveMain).toHaveBeenCalledTimes(1);
    expect(savedCards()).toEqual([nativeCard('a', 0, 0), nativeCard('b', 1, 0), nativeCard('c', 2, 0)]);
  });

  it('places the first card on a board with no row', async () => {
    vi.mocked(dashboardLayoutDb.getMainStored).mockReturnValue(okAsync(null));

    const result = await cardsUseCase.addCardToLayout(widgetCard('app.dot'));

    expect(result).toEqual({ ok: true });
    expect(savedCards()).toEqual([widgetCard('app.dot')]);
  });

  it('rejects a duplicate id without saving', async () => {
    vi.mocked(dashboardLayoutDb.getMainStored).mockReturnValue(storedBoard([widgetCard('app.dot')]));

    const result = await cardsUseCase.addCardToLayout(widgetCard('app.dot'));

    expect(result).toEqual({ ok: false });
    expect(dashboardLayoutDb.saveMain).not.toHaveBeenCalled();
  });
});

describe('removeCardFromLayout', () => {
  it('removes the card and packs the board', async () => {
    vi.mocked(dashboardLayoutDb.getMainStored).mockReturnValue(storedBoard([nativeCard('a', 0, 0), nativeCard('b', 0, 4)]));

    const removed = await cardsUseCase.removeCardFromLayout('a');

    expect(removed).toBe(true);
    expect(savedCards()).toEqual([nativeCard('b', 0, 0)]);
  });

  it('returns false for an unknown id without saving', async () => {
    vi.mocked(dashboardLayoutDb.getMainStored).mockReturnValue(storedBoard([nativeCard('a', 0, 0)]));

    const removed = await cardsUseCase.removeCardFromLayout('missing');

    expect(removed).toBe(false);
    expect(dashboardLayoutDb.saveMain).not.toHaveBeenCalled();
  });
});

describe('resizeCardToGridSize', () => {
  it('saves the resized card once', async () => {
    vi.mocked(dashboardLayoutDb.getMainStored).mockReturnValue(storedBoard([nativeCard('a', 0, 0)]));

    const result = await cardsUseCase.resizeCardToGridSize('a', { w: 1, h: 8 });

    expect(result).toEqual({ ok: true });
    expect(dashboardLayoutDb.saveMain).toHaveBeenCalledTimes(1);
    expect(savedCards()?.[0]).toMatchObject({ i: 'a', w: 1, h: 8 });
  });

  it('skips the write for an unchanged size', async () => {
    vi.mocked(dashboardLayoutDb.getMainStored).mockReturnValue(storedBoard([nativeCard('a', 0, 0)]));

    const result = await cardsUseCase.resizeCardToGridSize('a', { w: 1, h: 4 });

    expect(result).toEqual({ ok: true });
    expect(dashboardLayoutDb.saveMain).not.toHaveBeenCalled();
  });

  it('returns not ok for an unknown id', async () => {
    vi.mocked(dashboardLayoutDb.getMainStored).mockReturnValue(storedBoard([nativeCard('a', 0, 0)]));

    const result = await cardsUseCase.resizeCardToGridSize('missing', { w: 1, h: 8 });

    expect(result).toEqual({ ok: false });
    expect(dashboardLayoutDb.saveMain).not.toHaveBeenCalled();
  });
});

describe('arrangeCards', () => {
  it('saves the moved cards', async () => {
    vi.mocked(dashboardLayoutDb.getMainStored).mockReturnValue(storedBoard([nativeCard('a', 0, 0), nativeCard('b', 1, 0)]));

    const arranged = await cardsUseCase.arrangeCards([{ i: 'a', x: 2, y: 0 }]);

    expect(arranged).toBe(true);
    expect(savedCards()).toEqual([nativeCard('a', 2, 0), nativeCard('b', 1, 0)]);
  });

  it('skips the write for unchanged positions', async () => {
    vi.mocked(dashboardLayoutDb.getMainStored).mockReturnValue(storedBoard([nativeCard('a', 0, 0), nativeCard('b', 1, 0)]));

    const arranged = await cardsUseCase.arrangeCards([
      { i: 'a', x: 0, y: 0 },
      { i: 'b', x: 1, y: 0 },
    ]);

    expect(arranged).toBe(false);
    expect(dashboardLayoutDb.saveMain).not.toHaveBeenCalled();
  });
});

describe('cleanUpCards', () => {
  it('saves the cleaned-up board', async () => {
    vi.mocked(dashboardLayoutDb.getMainStored).mockReturnValue(storedBoard([nativeCard('a', 0, 0), nativeCard('b', 2, 0)]));

    const cleaned = await cardsUseCase.cleanUpCards();

    expect(cleaned).toBe(true);
    expect(savedCards()).toEqual([nativeCard('a', 0, 0), nativeCard('b', 1, 0)]);
  });

  it('does not save a board that is already clean', async () => {
    vi.mocked(dashboardLayoutDb.getMainStored).mockReturnValue(storedBoard([nativeCard('a', 0, 0), nativeCard('b', 1, 0)]));

    expect(await cardsUseCase.cleanUpCards()).toBe(false);
    expect(dashboardLayoutDb.saveMain).not.toHaveBeenCalled();
  });
});

// Each call changes the board the tests below seed (`[a(0,0), b(2,0)]`), so it always
// writes, and only a failing read or write turns the result into a failure.
const boardWrites: [string, () => Promise<boolean | { ok: boolean }>][] = [
  ['addCardToLayout', () => cardsUseCase.addCardToLayout(nativeCard('c', 0, 0))],
  ['removeCardFromLayout', () => cardsUseCase.removeCardFromLayout('a')],
  ['resizeCardToGridSize', () => cardsUseCase.resizeCardToGridSize('a', { w: 1, h: 8 })],
  ['arrangeCards', () => cardsUseCase.arrangeCards([{ i: 'a', x: 3, y: 0 }])],
  ['cleanUpCards', () => cardsUseCase.cleanUpCards()],
];

const okOf = (result: boolean | { ok: boolean }) => (typeof result === 'boolean' ? result : result.ok);

describe.each(boardWrites)('%s', (_, call) => {
  it('fails without writing when the read fails', async () => {
    vi.mocked(dashboardLayoutDb.getMainStored).mockReturnValue(errAsync(new Error('db')));

    expect(okOf(await call())).toBe(false);
    expect(dashboardLayoutDb.saveMain).not.toHaveBeenCalled();
  });

  it('fails when the write fails', async () => {
    vi.mocked(dashboardLayoutDb.getMainStored).mockReturnValue(storedBoard([nativeCard('a', 0, 0), nativeCard('b', 2, 0)]));
    vi.mocked(dashboardLayoutDb.saveMain).mockReturnValue(errAsync(new Error('db')));

    expect(okOf(await call())).toBe(false);
    expect(dashboardLayoutDb.saveMain).toHaveBeenCalledTimes(1);
  });

  it('keeps the stored favourites', async () => {
    vi.mocked(dashboardLayoutDb.getMainStored).mockReturnValue(
      storedBoard([nativeCard('a', 0, 0), nativeCard('b', 2, 0)], ['x', 'y']),
    );

    expect(okOf(await call())).toBe(true);
    expect(savedMain()?.favorites).toEqual(['x', 'y']);
  });

  // A row saved before the favourites left the board holds them in a folder card and has no list.
  it('saves the items of a stored folder card as the favourites', async () => {
    const folderCard: DashboardCard = { ...nativeCard('f', 1, 4), payload: { kind: 'folder', items: ['x'] } };
    vi.mocked(dashboardLayoutDb.getMainStored).mockReturnValue(
      okAsync({ cards: [nativeCard('a', 0, 0), nativeCard('b', 2, 0), folderCard] }),
    );

    expect(okOf(await call())).toBe(true);
    expect(savedMain()?.favorites).toEqual(['x']);
    expect(savedMain()?.board.map(card => card.payload.kind)).not.toContain('folder');
  });
});

it('seedDefaultMainLayout fails without writing when the read fails', async () => {
  vi.mocked(dashboardLayoutDb.getMainStored).mockReturnValue(errAsync(new Error('db')));

  expect(await cardsUseCase.seedDefaultMainLayout('browse.dot')).toBe(false);
  expect(dashboardLayoutDb.saveMain).not.toHaveBeenCalled();
});
