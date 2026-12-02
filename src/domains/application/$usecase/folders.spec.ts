import { errAsync, okAsync } from 'neverthrow';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { FAVORITES_FOLDER_ID } from '../dashboard-layout/constants';
import { dashboardLayoutDb } from '../dashboard-layout/repository';
import { type DashboardCard } from '../dashboard-layout/types';

import { foldersUseCase } from './folders';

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

const nativeCard = (id: string, x: number): DashboardCard => ({
  i: id,
  x,
  y: 0,
  w: 1,
  h: 4,
  payload: { kind: `native:${id}` },
});

const widgetCard = (id: string): DashboardCard => ({
  i: id,
  x: 0,
  y: 0,
  w: 2,
  h: 4,
  payload: { kind: 'product:widget', productId: id },
});

// Spelled out rather than built from the production constants: asking the code
// under test for the expectation would pass whatever it produced.
const seededFavouritesFolder = (items: string[], x: number): DashboardCard => ({
  i: FAVORITES_FOLDER_ID,
  x,
  y: 0,
  w: 1,
  h: 4,
  minW: 1,
  maxW: 1,
  minH: 2,
  maxH: 8,
  resizeHandles: ['s'],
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

describe('foldersUseCase.addToFavorites', () => {
  it('creates the favourites folder and adds the icon when none exists', async () => {
    vi.mocked(dashboardLayoutDb.getMainStored).mockReturnValue(storedBoard([]));

    const result = await foldersUseCase.addToFavorites('chat');

    expect(result).toEqual({ ok: true });
    expect(savedCards()).toEqual([seededFavouritesFolder(['chat'], 0)]);
  });

  it('creates the favourites folder on a board with no row', async () => {
    vi.mocked(dashboardLayoutDb.getMainStored).mockReturnValue(okAsync(null));

    const result = await foldersUseCase.addToFavorites('chat');

    expect(result).toEqual({ ok: true });
    expect(savedCards()).toEqual([seededFavouritesFolder(['chat'], 0)]);
  });

  it('rejects adding an icon already in favourites without saving', async () => {
    vi.mocked(dashboardLayoutDb.getMainStored).mockReturnValue(storedBoard([favouritesFolder(['chat'])]));

    const result = await foldersUseCase.addToFavorites('chat');

    expect(result).toEqual({ ok: false });
    expect(dashboardLayoutDb.saveMainCards).not.toHaveBeenCalled();
  });

  // A product's standalone widget and its favourites membership are independent
  // placements (mirror of removeItemFromFolder's coexistence guarantee). Adding
  // to favourites must NOT sweep a coexisting top-level product widget — the bug
  // that made `browse.dot` (the default seeded widget) vanish from the dashboard.
  it('keeps a coexisting top-level product widget when seeding the favourites folder', async () => {
    vi.mocked(dashboardLayoutDb.getMainStored).mockReturnValue(storedBoard([widgetCard('browse.dot')]));

    const result = await foldersUseCase.addToFavorites('browse.dot');

    expect(result).toEqual({ ok: true });
    expect(savedCards()).toEqual([widgetCard('browse.dot'), seededFavouritesFolder(['browse.dot'], 2)]);
  });

  it('keeps a coexisting top-level product widget when the favourites folder already exists', async () => {
    vi.mocked(dashboardLayoutDb.getMainStored).mockReturnValue(
      storedBoard([{ ...widgetCard('browse.dot'), x: 1 }, favouritesFolder(['a'])]),
    );

    const result = await foldersUseCase.addToFavorites('browse.dot');

    expect(result).toEqual({ ok: true });
    expect(savedCards()).toEqual([{ ...widgetCard('browse.dot'), x: 1 }, favouritesFolder(['a', 'browse.dot'])]);
  });
});

describe('foldersUseCase.addItemToFolder', () => {
  it('rejects a folder the board does not hold without saving', async () => {
    vi.mocked(dashboardLayoutDb.getMainStored).mockReturnValue(storedBoard([favouritesFolder(['a'])]));

    const result = await foldersUseCase.addItemToFolder('missing', 'chat');

    expect(result).toEqual({ ok: false });
    expect(dashboardLayoutDb.saveMainCards).not.toHaveBeenCalled();
  });
});

describe('foldersUseCase.isIconInFavorites', () => {
  it('reports whether the favourites folder holds the icon', async () => {
    vi.mocked(dashboardLayoutDb.getMainStored).mockReturnValue(storedBoard([favouritesFolder(['chat'])]));

    expect(await foldersUseCase.isIconInFavorites('chat')).toBe(true);
    expect(await foldersUseCase.isIconInFavorites('other')).toBe(false);
  });

  it('reports false on a board with no row', async () => {
    vi.mocked(dashboardLayoutDb.getMainStored).mockReturnValue(okAsync(null));

    expect(await foldersUseCase.isIconInFavorites('chat')).toBe(false);
  });
});

describe('foldersUseCase.reorderFolderItems', () => {
  it('reorders the given ids in place, keeping other items in their slots', async () => {
    vi.mocked(dashboardLayoutDb.getMainStored).mockReturnValue(storedBoard([favouritesFolder(['chat', 'a', 'b'])]));

    const ok = await foldersUseCase.reorderFolderItems(FAVORITES_FOLDER_ID, ['b', 'a']);

    expect(ok).toBe(true);
    // 'chat' (outside the reordered subset) stays in slot 0; 'a'/'b' swap.
    expect(savedCards()).toEqual([favouritesFolder(['chat', 'b', 'a'])]);
  });

  it('does not save when the resulting order is unchanged', async () => {
    vi.mocked(dashboardLayoutDb.getMainStored).mockReturnValue(storedBoard([favouritesFolder(['a', 'b', 'c'])]));

    const ok = await foldersUseCase.reorderFolderItems(FAVORITES_FOLDER_ID, ['a', 'b', 'c']);

    expect(ok).toBe(false);
    expect(dashboardLayoutDb.saveMainCards).not.toHaveBeenCalled();
  });
});

describe('foldersUseCase.removeItemFromFolder', () => {
  it('removes only the favourites icon when a native widget of the same id coexists', async () => {
    vi.mocked(dashboardLayoutDb.getMainStored).mockReturnValue(storedBoard([favouritesFolder(['chat']), nativeCard('chat', 1)]));

    const removed = await foldersUseCase.removeItemFromFolder('chat');

    expect(removed).toBe(true);
    expect(savedCards()).toEqual([favouritesFolder([]), nativeCard('chat', 1)]);
  });

  it('returns false for an item no folder holds without saving', async () => {
    vi.mocked(dashboardLayoutDb.getMainStored).mockReturnValue(storedBoard([favouritesFolder(['a'])]));

    const removed = await foldersUseCase.removeItemFromFolder('chat');

    expect(removed).toBe(false);
    expect(dashboardLayoutDb.saveMainCards).not.toHaveBeenCalled();
  });
});

// Each call changes the board below, so only the failing read, write or missing
// row can turn the result into a failure.
const writingCalls: [string, () => Promise<boolean | { ok: boolean }>][] = [
  ['addItemToFolder', () => foldersUseCase.addItemToFolder(FAVORITES_FOLDER_ID, 'chat')],
  ['addToFavorites', () => foldersUseCase.addToFavorites('chat')],
  ['removeItemFromFolder', () => foldersUseCase.removeItemFromFolder('a')],
  ['reorderFolderItems', () => foldersUseCase.reorderFolderItems(FAVORITES_FOLDER_ID, ['b', 'a'])],
];

const okOf = (result: boolean | { ok: boolean }) => (typeof result === 'boolean' ? result : result.ok);

describe.each(writingCalls)('%s', (_, call) => {
  it('fails without writing when the read fails', async () => {
    vi.mocked(dashboardLayoutDb.getMainStored).mockReturnValue(errAsync(new Error('db')));

    expect(okOf(await call())).toBe(false);
    expect(dashboardLayoutDb.saveMainCards).not.toHaveBeenCalled();
  });

  it('fails when the write fails', async () => {
    vi.mocked(dashboardLayoutDb.getMainStored).mockReturnValue(storedBoard([favouritesFolder(['a', 'b'])]));
    vi.mocked(dashboardLayoutDb.saveMainCards).mockReturnValue(errAsync(new Error('db')));

    expect(okOf(await call())).toBe(false);
    expect(dashboardLayoutDb.saveMainCards).toHaveBeenCalledTimes(1);
  });
});

// With no row there is no folder to change; only adding to favourites creates one.
const noRowCalls: [string, () => Promise<boolean>][] = [
  ['removeItemFromFolder', () => foldersUseCase.removeItemFromFolder('a')],
  ['reorderFolderItems', () => foldersUseCase.reorderFolderItems(FAVORITES_FOLDER_ID, ['b', 'a'])],
];

describe.each(noRowCalls)('%s', (_, call) => {
  it('fails without writing on a board with no row', async () => {
    vi.mocked(dashboardLayoutDb.getMainStored).mockReturnValue(okAsync(null));

    expect(await call()).toBe(false);
    expect(dashboardLayoutDb.saveMainCards).not.toHaveBeenCalled();
  });
});

it('isIconInFavorites reports false when the read fails', async () => {
  vi.mocked(dashboardLayoutDb.getMainStored).mockReturnValue(errAsync(new Error('db')));

  expect(await foldersUseCase.isIconInFavorites('chat')).toBe(false);
});
