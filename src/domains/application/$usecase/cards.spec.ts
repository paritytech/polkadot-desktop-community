import 'fake-indexeddb/auto';

import { errAsync, okAsync } from 'neverthrow';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { FAVORITES_FOLDER_ID } from '../dashboard-layout/constants';
import { dashboardLayoutDb } from '../dashboard-layout/repository';
import { readMainBoard, saveMainBoard } from '../dashboard-layout/resource';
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
const favouritesFolder = (items: string[]): DashboardCard => ({
  i: FAVORITES_FOLDER_ID,
  x: 0,
  y: 0,
  w: 1,
  h: 4,
  minH: 2,
  maxW: 1,
  payload: { kind: 'folder', items },
});

const storedBoard = (cards: DashboardCard[]) => okAsync({ cards });
const savedCards = () => vi.mocked(dashboardLayoutDb.saveMainCards).mock.calls[0]?.[0];

// The repository is a plain object, so its reads and writes are spied in place:
// nothing reaches Dexie, and the use case is the only real code on the path.
beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(dashboardLayoutDb, 'getMainStored').mockReturnValue(storedBoard([]));
  vi.spyOn(dashboardLayoutDb, 'saveMainCards').mockReturnValue(okAsync(undefined));
});

describe('seedDefaultMainLayout', () => {
  it('seeds the default board when no row exists yet', async () => {
    vi.mocked(dashboardLayoutDb.getMainStored).mockReturnValue(okAsync(null));

    const seeded = await cardsUseCase.seedDefaultMainLayout('browse.dot');

    expect(seeded).toBe(true);
    // Spelled out rather than compared against `dashboardLayoutService.defaultCards`:
    // asking the production helper for the expectation would pass whatever it returned.
    expect(dashboardLayoutDb.saveMainCards).toHaveBeenCalledWith([
      {
        i: 'browse.dot',
        x: 1,
        y: 0,
        w: 2,
        h: 4,
        minW: 1,
        maxW: 2,
        minH: 4,
        maxH: 8,
        resizeHandles: ['s'],
        payload: { kind: 'product:widget', productId: 'browse.dot' },
      },
    ]);
  });

  it('does not seed an emptied board', async () => {
    vi.mocked(dashboardLayoutDb.getMainStored).mockReturnValue(storedBoard([]));

    const seeded = await cardsUseCase.seedDefaultMainLayout('browse.dot');

    expect(seeded).toBe(false);
    expect(dashboardLayoutDb.saveMainCards).not.toHaveBeenCalled();
  });

  it('does not seed an emptied board stored in Dexie', async () => {
    vi.restoreAllMocks();
    await saveMainBoard([]);

    const seeded = await cardsUseCase.seedDefaultMainLayout('browse.dot');

    expect(seeded).toBe(false);
    const board = await readMainBoard();
    expect(board._unsafeUnwrap()).toEqual([]);
  });

  it('returns false when the write fails', async () => {
    vi.mocked(dashboardLayoutDb.getMainStored).mockReturnValue(okAsync(null));
    vi.mocked(dashboardLayoutDb.saveMainCards).mockReturnValue(errAsync(new Error('db')));

    expect(await cardsUseCase.seedDefaultMainLayout('browse.dot')).toBe(false);
  });
});

describe('addCardToLayout', () => {
  it('places the card at the first free spot and saves the board', async () => {
    vi.mocked(dashboardLayoutDb.getMainStored).mockReturnValue(storedBoard([nativeCard('a', 0, 0), nativeCard('b', 1, 0)]));

    const result = await cardsUseCase.addCardToLayout(nativeCard('c', 0, 0));

    expect(result).toEqual({ ok: true });
    expect(dashboardLayoutDb.saveMainCards).toHaveBeenCalledTimes(1);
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
    expect(dashboardLayoutDb.saveMainCards).not.toHaveBeenCalled();
  });

  it('rejects the id of a folder without saving', async () => {
    vi.mocked(dashboardLayoutDb.getMainStored).mockReturnValue(storedBoard([favouritesFolder(['app.dot'])]));

    const result = await cardsUseCase.addCardToLayout({ ...widgetCard('app.dot'), i: FAVORITES_FOLDER_ID });

    expect(result).toEqual({ ok: false });
    expect(dashboardLayoutDb.saveMainCards).not.toHaveBeenCalled();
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
    expect(dashboardLayoutDb.saveMainCards).not.toHaveBeenCalled();
  });
});

describe('resizeCardToGridSize', () => {
  it('saves the resized card once', async () => {
    vi.mocked(dashboardLayoutDb.getMainStored).mockReturnValue(storedBoard([nativeCard('a', 0, 0)]));

    const result = await cardsUseCase.resizeCardToGridSize('a', { w: 1, h: 8 });

    expect(result).toEqual({ ok: true });
    expect(dashboardLayoutDb.saveMainCards).toHaveBeenCalledTimes(1);
    expect(savedCards()?.[0]).toMatchObject({ i: 'a', w: 1, h: 8 });
  });

  it('skips the write for an unchanged size', async () => {
    vi.mocked(dashboardLayoutDb.getMainStored).mockReturnValue(storedBoard([nativeCard('a', 0, 0)]));

    const result = await cardsUseCase.resizeCardToGridSize('a', { w: 1, h: 4 });

    expect(result).toEqual({ ok: true });
    expect(dashboardLayoutDb.saveMainCards).not.toHaveBeenCalled();
  });

  it('returns not ok for an unknown id', async () => {
    vi.mocked(dashboardLayoutDb.getMainStored).mockReturnValue(storedBoard([nativeCard('a', 0, 0)]));

    const result = await cardsUseCase.resizeCardToGridSize('missing', { w: 1, h: 8 });

    expect(result).toEqual({ ok: false });
    expect(dashboardLayoutDb.saveMainCards).not.toHaveBeenCalled();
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
    expect(dashboardLayoutDb.saveMainCards).not.toHaveBeenCalled();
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
    expect(dashboardLayoutDb.saveMainCards).not.toHaveBeenCalled();
  });
});

// Each call changes the board the write test seeds below (`addCardToLayout` adds a
// new card to it), so only the failing read or write can turn the result into a failure.
const failingCalls: [string, () => Promise<boolean | { ok: boolean }>][] = [
  ['addCardToLayout', () => cardsUseCase.addCardToLayout(nativeCard('c', 0, 0))],
  ['removeCardFromLayout', () => cardsUseCase.removeCardFromLayout('a')],
  ['resizeCardToGridSize', () => cardsUseCase.resizeCardToGridSize('a', { w: 1, h: 8 })],
  ['arrangeCards', () => cardsUseCase.arrangeCards([{ i: 'a', x: 3, y: 0 }])],
  ['cleanUpCards', () => cardsUseCase.cleanUpCards()],
];

const okOf = (result: boolean | { ok: boolean }) => (typeof result === 'boolean' ? result : result.ok);

describe.each(failingCalls)('%s', (_, call) => {
  it('fails without writing when the read fails', async () => {
    vi.mocked(dashboardLayoutDb.getMainStored).mockReturnValue(errAsync(new Error('db')));

    expect(okOf(await call())).toBe(false);
    expect(dashboardLayoutDb.saveMainCards).not.toHaveBeenCalled();
  });

  it('fails when the write fails', async () => {
    vi.mocked(dashboardLayoutDb.getMainStored).mockReturnValue(storedBoard([nativeCard('a', 0, 0), nativeCard('b', 2, 0)]));
    vi.mocked(dashboardLayoutDb.saveMainCards).mockReturnValue(errAsync(new Error('db')));

    expect(okOf(await call())).toBe(false);
    expect(dashboardLayoutDb.saveMainCards).toHaveBeenCalledTimes(1);
  });
});

it('seedDefaultMainLayout fails without writing when the read fails', async () => {
  vi.mocked(dashboardLayoutDb.getMainStored).mockReturnValue(errAsync(new Error('db')));

  expect(await cardsUseCase.seedDefaultMainLayout('browse.dot')).toBe(false);
  expect(dashboardLayoutDb.saveMainCards).not.toHaveBeenCalled();
});
