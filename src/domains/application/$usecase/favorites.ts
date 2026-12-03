import { readMainDashboard, saveMainDashboard } from '../dashboard-layout/resource';
import { type MainDashboard } from '../dashboard-layout/types';

const EMPTY_MAIN: MainDashboard = { board: [], favorites: [] };

// Appends an item to the favourites. Rejects an item already in the list. The
// board is saved as read: a product's widget on the board and its place in the
// favourites are independent, so favouriting one never takes its widget away.
async function addToFavorites(itemId: string): Promise<{ ok: boolean }> {
  const read = await readMainDashboard();
  if (read.isErr()) return { ok: false };
  const main = read.value ?? EMPTY_MAIN;

  if (main.favorites.includes(itemId)) return { ok: false };

  const saveResult = await saveMainDashboard({ ...main, favorites: [...main.favorites, itemId] });
  return { ok: saveResult.isOk() };
}

async function isInFavorites(itemId: string): Promise<boolean> {
  const read = await readMainDashboard();
  if (read.isErr() || !read.value) return false;
  return read.value.favorites.includes(itemId);
}

async function removeFromFavorites(itemId: string): Promise<boolean> {
  const read = await readMainDashboard();
  if (read.isErr() || !read.value) return false;
  const main = read.value;

  if (!main.favorites.includes(itemId)) return false;

  const saveResult = await saveMainDashboard({ ...main, favorites: main.favorites.filter(id => id !== itemId) });
  return saveResult.isOk();
}

// Reorders the favourites to match `orderedIds`. Only the ids present in
// `orderedIds` are reordered — in place, into the slots those ids currently
// occupy — so the ids outside the subset (a search-hidden set, the overflow
// behind "View more") keep their slots. The list order is the favourites' only
// placement, so this is the single write both the Favorites SPA and the
// dashboard use for drag-and-drop.
async function reorderFavorites(orderedIds: string[]): Promise<boolean> {
  const read = await readMainDashboard();
  if (read.isErr() || !read.value) return false;
  const main = read.value;

  const orderedSet = new Set(orderedIds);
  let cursor = 0;
  const next = main.favorites.map(id => (orderedSet.has(id) ? (orderedIds[cursor++] ?? id) : id));
  if (next.every((id, index) => id === main.favorites[index])) return false;

  const saveResult = await saveMainDashboard({ ...main, favorites: next });
  return saveResult.isOk();
}

export const favoritesUseCase = {
  addToFavorites,
  isInFavorites,
  removeFromFavorites,
  reorderFavorites,
};
