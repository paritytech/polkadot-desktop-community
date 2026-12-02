import {
  DEFAULT_RESIZE_HANDLES,
  FAVORITES_FOLDER_ID,
  FOLDER_DEFAULT_HEIGHT,
  FOLDER_MIN_HEIGHT,
  MAX_WIDGET_HEIGHT,
} from '../dashboard-layout/constants';
import { readMainBoard, saveMainBoard } from '../dashboard-layout/resource';
import { dashboardLayoutService } from '../dashboard-layout/service';
import { type DashboardCard } from '../dashboard-layout/types';

function findFolderById(cards: DashboardCard[], folderId: string): DashboardCard | null {
  return cards.find(card => dashboardLayoutService.isFolderCard(card) && card.i === folderId) ?? null;
}

function createFavoritesFolder(itemId: string): DashboardCard {
  return {
    i: FAVORITES_FOLDER_ID,
    x: 0,
    y: 0,
    w: 1,
    h: FOLDER_DEFAULT_HEIGHT,
    minW: 1,
    maxW: 1,
    minH: FOLDER_MIN_HEIGHT,
    maxH: MAX_WIDGET_HEIGHT,
    resizeHandles: [...DEFAULT_RESIZE_HANDLES],
    payload: { kind: 'folder', items: [itemId] },
  };
}

// Adds an item to a folder's items, placing the folder card if it does not yet
// exist. Placing is only supported for the favourites folder — any other target
// folder must already exist (a user folder is created by the user, not implied
// by an add). Rejects when the item is already in the folder.
async function addItemToFolder(folderId: string, itemId: string): Promise<{ ok: boolean }> {
  const board = await readMainBoard();
  if (board.isErr()) return { ok: false };
  const cards = board.value ?? [];

  const existing = findFolderById(cards, folderId);
  const folder = existing ? dashboardLayoutService.asFolder(existing) : null;
  if (folder?.items.includes(itemId)) return { ok: false };
  if (!folder && folderId !== FAVORITES_FOLDER_ID) return { ok: false };

  // Adding to a folder mutates folder `items` only — it must NOT sweep a
  // coexisting top-level card of the same id. A product's standalone widget and
  // its favourites membership are independent placements (symmetric with
  // `removeItemFromFolder`); stripping here made `browse.dot` — the default
  // seeded widget whose card id equals its productId — vanish from the dashboard.
  const next = folder
    ? cards.map(card => (card === existing ? { ...card, payload: { ...folder, items: [...folder.items, itemId] } } : card))
    : dashboardLayoutService.placeCard(cards, createFavoritesFolder(itemId));

  const saveResult = await saveMainBoard(next);
  return { ok: saveResult.isOk() };
}

function addToFavorites(itemId: string): Promise<{ ok: boolean }> {
  return addItemToFolder(FAVORITES_FOLDER_ID, itemId);
}

async function isIconInFavorites(iconId: string): Promise<boolean> {
  const board = await readMainBoard();
  if (board.isErr() || !board.value) return false;
  return dashboardLayoutService.favoriteProductIds(board.value).has(iconId);
}

async function removeItemFromFolder(itemId: string): Promise<boolean> {
  const board = await readMainBoard();
  if (board.isErr() || !board.value) return false;

  let changed = false;
  const next = board.value.map(card => {
    const folder = dashboardLayoutService.asFolder(card);
    if (!folder || !folder.items.includes(itemId)) return card;
    changed = true;
    return { ...card, payload: { ...folder, items: folder.items.filter(id => id !== itemId) } };
  });

  if (!changed) return false;
  const saveResult = await saveMainBoard(next);
  return saveResult.isOk();
}

// Reorders a folder's `items` to match `orderedItemIds`. Only the ids present in
// `orderedItemIds` are reordered — in place, into the slots those ids currently
// occupy — so items outside the subset (native favourites, a search-hidden set,
// the overflow beyond a widget's visible cap) keep their slots. `items` order is
// the folder's only placement, so this is the single write both the Favorites SPA
// and the Favorites widget use for drag-and-drop.
async function reorderFolderItems(folderId: string, orderedItemIds: string[]): Promise<boolean> {
  const board = await readMainBoard();
  if (board.isErr() || !board.value) return false;

  const existing = findFolderById(board.value, folderId);
  const folder = existing ? dashboardLayoutService.asFolder(existing) : null;
  if (!folder) return false;

  const orderedSet = new Set(orderedItemIds);
  let cursor = 0;
  const nextItems = folder.items.map(id => (orderedSet.has(id) ? (orderedItemIds[cursor++] ?? id) : id));
  if (nextItems.every((id, index) => id === folder.items[index])) return false;

  const next = board.value.map(card => (card === existing ? { ...card, payload: { ...folder, items: nextItems } } : card));
  const saveResult = await saveMainBoard(next);
  return saveResult.isOk();
}

export const foldersUseCase = {
  addItemToFolder,
  addToFavorites,
  isIconInFavorites,
  removeItemFromFolder,
  reorderFolderItems,
};
