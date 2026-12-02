import { readMainBoard, saveMainBoard } from '../dashboard-layout/resource';
import { dashboardLayoutService } from '../dashboard-layout/service';
import { type DashboardCard } from '../dashboard-layout/types';

// First-run seed: persist the default board only when no row was ever stored, so
// a board the user emptied stays empty. Returns whether it actually seeded, so a
// caller can pair it with companion first-run setup (e.g. committing the default
// product).
async function seedDefaultMainLayout(productId: string): Promise<boolean> {
  const board = await readMainBoard();
  if (board.isErr() || board.value !== null) return false;

  const saveResult = await saveMainBoard(dashboardLayoutService.defaultCards(productId));
  return saveResult.isOk();
}

// Places a single top-level card: reject a duplicate of this id → sweep a legacy
// same-id card (a folder of the same id survives) → place → persist. The card's
// content payload is opaque, so this path is identical for every kind. The
// favourites-folder add path (folders.ts) mutates folder items instead.
async function addCardToLayout(card: DashboardCard): Promise<{ ok: boolean }> {
  const board = await readMainBoard();
  if (board.isErr()) return { ok: false };
  const cards = board.value ?? [];

  if (dashboardLayoutService.hasCard(cards, card.i)) return { ok: false };

  const stripped = dashboardLayoutService.stripLegacyTopLevelCard(cards, card.i);
  const saveResult = await saveMainBoard(dashboardLayoutService.placeCard(stripped, card));
  return { ok: saveResult.isOk() };
}

async function removeCardFromLayout(cardId: string): Promise<boolean> {
  const board = await readMainBoard();
  if (board.isErr() || !board.value) return false;

  const next = dashboardLayoutService.removeCard(board.value, cardId);
  if (!next) return false;

  const saveResult = await saveMainBoard(next);
  return saveResult.isOk();
}

async function resizeCardToGridSize(cardId: string, size: { w: number; h: number }): Promise<{ ok: boolean }> {
  const board = await readMainBoard();
  if (board.isErr() || !board.value) return { ok: false };

  const next = dashboardLayoutService.resizeCard(board.value, cardId, size);
  if (!next) return { ok: false };
  if (next === board.value) return { ok: true };

  const saveResult = await saveMainBoard(next);
  return { ok: saveResult.isOk() };
}

async function arrangeCards(positions: readonly { i: string; x: number; y: number }[]): Promise<boolean> {
  const board = await readMainBoard();
  if (board.isErr() || !board.value) return false;

  const next = dashboardLayoutService.arrangeCards(board.value, positions);
  if (next === board.value) return false;

  const saveResult = await saveMainBoard(next);
  return saveResult.isOk();
}

async function cleanUpCards(): Promise<boolean> {
  const board = await readMainBoard();
  if (board.isErr() || !board.value) return false;

  const saveResult = await saveMainBoard(dashboardLayoutService.cleanUpCards(board.value));
  return saveResult.isOk();
}

export const cardsUseCase = {
  addCardToLayout,
  arrangeCards,
  cleanUpCards,
  removeCardFromLayout,
  resizeCardToGridSize,
  seedDefaultMainLayout,
};
