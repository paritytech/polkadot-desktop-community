import { errAsync, okAsync } from 'neverthrow';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { dashboardLayoutDb } from '../dashboard-layout/repository';
import { type DashboardCard } from '../dashboard-layout/types';

import { favoritesUseCase } from './favorites';

const widgetCard = (id: string): DashboardCard => ({
  i: id,
  x: 0,
  y: 0,
  w: 1,
  h: 4,
  payload: { kind: 'product:widget', productId: id },
});

const storedRow = (cards: DashboardCard[], favorites: string[]) => okAsync({ cards, favorites });
const savedMain = () => vi.mocked(dashboardLayoutDb.saveMain).mock.calls[0]?.[0];

// The repository is a plain object, so its reads and writes are spied in place:
// nothing reaches Dexie, and the use case is the only real code on the path.
beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(dashboardLayoutDb, 'getMainStored').mockReturnValue(storedRow([], []));
  vi.spyOn(dashboardLayoutDb, 'saveMain').mockReturnValue(okAsync(undefined));
});

describe('favoritesUseCase.addToFavorites', () => {
  it('adds the item to an empty list', async () => {
    const result = await favoritesUseCase.addToFavorites('chat');

    expect(result).toEqual({ ok: true });
    expect(savedMain()).toEqual({ board: [], favorites: ['chat'] });
  });

  it('starts the list on a dashboard with no row', async () => {
    vi.mocked(dashboardLayoutDb.getMainStored).mockReturnValue(okAsync(null));

    const result = await favoritesUseCase.addToFavorites('x');

    expect(result).toEqual({ ok: true });
    expect(savedMain()).toEqual({ board: [], favorites: ['x'] });
  });

  it('rejects an item already in the list without saving', async () => {
    vi.mocked(dashboardLayoutDb.getMainStored).mockReturnValue(storedRow([], ['chat']));

    const result = await favoritesUseCase.addToFavorites('chat');

    expect(result).toEqual({ ok: false });
    expect(dashboardLayoutDb.saveMain).not.toHaveBeenCalled();
  });

  // A product's widget on the board and its place in the favourites are independent:
  // favouriting the default seeded widget must not take it off the board.
  it('keeps the board', async () => {
    vi.mocked(dashboardLayoutDb.getMainStored).mockReturnValue(storedRow([widgetCard('browse.dot')], ['a']));

    const result = await favoritesUseCase.addToFavorites('browse.dot');

    expect(result).toEqual({ ok: true });
    expect(savedMain()).toEqual({ board: [widgetCard('browse.dot')], favorites: ['a', 'browse.dot'] });
  });
});

describe('favoritesUseCase.isInFavorites', () => {
  it('reports whether the list holds the item', async () => {
    vi.mocked(dashboardLayoutDb.getMainStored).mockReturnValue(storedRow([], ['chat']));

    expect(await favoritesUseCase.isInFavorites('chat')).toBe(true);
    expect(await favoritesUseCase.isInFavorites('other')).toBe(false);
  });

  it('reports false on a dashboard with no row', async () => {
    vi.mocked(dashboardLayoutDb.getMainStored).mockReturnValue(okAsync(null));

    expect(await favoritesUseCase.isInFavorites('chat')).toBe(false);
  });

  it('reports false when the read fails', async () => {
    vi.mocked(dashboardLayoutDb.getMainStored).mockReturnValue(errAsync(new Error('db')));

    expect(await favoritesUseCase.isInFavorites('chat')).toBe(false);
  });
});

describe('favoritesUseCase.removeFromFavorites', () => {
  it('removes the item and keeps the board', async () => {
    vi.mocked(dashboardLayoutDb.getMainStored).mockReturnValue(storedRow([widgetCard('chat')], ['a', 'chat']));

    const removed = await favoritesUseCase.removeFromFavorites('chat');

    expect(removed).toBe(true);
    expect(savedMain()).toEqual({ board: [widgetCard('chat')], favorites: ['a'] });
  });

  it('returns false for an item not in the list without saving', async () => {
    vi.mocked(dashboardLayoutDb.getMainStored).mockReturnValue(storedRow([], ['a']));

    const removed = await favoritesUseCase.removeFromFavorites('chat');

    expect(removed).toBe(false);
    expect(dashboardLayoutDb.saveMain).not.toHaveBeenCalled();
  });
});

describe('favoritesUseCase.reorderFavorites', () => {
  it('moves only the given ids, into the slots they hold', async () => {
    vi.mocked(dashboardLayoutDb.getMainStored).mockReturnValue(storedRow([widgetCard('w')], ['a', 'b', 'c']));

    const ok = await favoritesUseCase.reorderFavorites(['c', 'a']);

    expect(ok).toBe(true);
    // 'b' is outside the reordered subset, so it keeps slot 1; 'a' and 'c' swap.
    expect(savedMain()).toEqual({ board: [widgetCard('w')], favorites: ['c', 'b', 'a'] });
  });

  it('does not save an unchanged order', async () => {
    vi.mocked(dashboardLayoutDb.getMainStored).mockReturnValue(storedRow([], ['a', 'b', 'c']));

    const ok = await favoritesUseCase.reorderFavorites(['a', 'b', 'c']);

    expect(ok).toBe(false);
    expect(dashboardLayoutDb.saveMain).not.toHaveBeenCalled();
  });
});

// Each call changes the list below, so only the failing read or write can turn the result into a failure.
const writingCalls: [string, () => Promise<boolean | { ok: boolean }>][] = [
  ['addToFavorites', () => favoritesUseCase.addToFavorites('chat')],
  ['removeFromFavorites', () => favoritesUseCase.removeFromFavorites('a')],
  ['reorderFavorites', () => favoritesUseCase.reorderFavorites(['b', 'a'])],
];

const okOf = (result: boolean | { ok: boolean }) => (typeof result === 'boolean' ? result : result.ok);

describe.each(writingCalls)('%s', (_, call) => {
  it('fails without writing when the read fails', async () => {
    vi.mocked(dashboardLayoutDb.getMainStored).mockReturnValue(errAsync(new Error('db')));

    expect(okOf(await call())).toBe(false);
    expect(dashboardLayoutDb.saveMain).not.toHaveBeenCalled();
  });

  it('fails when the write fails', async () => {
    vi.mocked(dashboardLayoutDb.getMainStored).mockReturnValue(storedRow([], ['a', 'b']));
    vi.mocked(dashboardLayoutDb.saveMain).mockReturnValue(errAsync(new Error('db')));

    expect(okOf(await call())).toBe(false);
    expect(dashboardLayoutDb.saveMain).toHaveBeenCalledTimes(1);
  });
});

// With no row there is no list to change; only adding to favourites starts one.
const noRowCalls: [string, () => Promise<boolean>][] = [
  ['removeFromFavorites', () => favoritesUseCase.removeFromFavorites('a')],
  ['reorderFavorites', () => favoritesUseCase.reorderFavorites(['b', 'a'])],
];

describe.each(noRowCalls)('%s', (_, call) => {
  it('fails without writing on a dashboard with no row', async () => {
    vi.mocked(dashboardLayoutDb.getMainStored).mockReturnValue(okAsync(null));

    expect(await call()).toBe(false);
    expect(dashboardLayoutDb.saveMain).not.toHaveBeenCalled();
  });
});
