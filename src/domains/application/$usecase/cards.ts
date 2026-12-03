import { readMainDashboard, saveMainDashboard } from '../dashboard-layout/resource';
import { dashboardLayoutService } from '../dashboard-layout/service';
import { type DashboardCard, type MainDashboard } from '../dashboard-layout/types';

const EMPTY_MAIN: MainDashboard = { board: [], favorites: [] };

// First-run seed: persist the default board only when no row was ever stored, so
// a board the user emptied stays empty. Returns whether it actually seeded, so a
// caller can pair it with companion first-run setup (e.g. committing the default
// product).
async function seedDefaultMainLayout(productId: string): Promise<boolean> {
  const main = await readMainDashboard();
  if (main.isErr() || main.value !== null) return false;

  const saveResult = await saveMainDashboard({ board: dashboardLayoutService.defaultCards(productId), favorites: [] });
  return saveResult.isOk();
}

// Places a single card: read the board → reject the add when any card already
// holds this id → place → save. The card's content payload is opaque, so this
// path is identical for every kind. The favourites are a separate list
// (favorites.ts), kept as they are by every board write.
async function addCardToLayout(card: DashboardCard): Promise<{ ok: boolean }> {
  const read = await readMainDashboard();
  if (read.isErr()) return { ok: false };
  const main = read.value ?? EMPTY_MAIN;

  if (dashboardLayoutService.hasCard(main.board, card.i)) return { ok: false };

  const saveResult = await saveMainDashboard({ ...main, board: dashboardLayoutService.placeCard(main.board, card) });
  return { ok: saveResult.isOk() };
}

async function removeCardFromLayout(cardId: string): Promise<boolean> {
  const read = await readMainDashboard();
  if (read.isErr() || !read.value) return false;
  const main = read.value;

  const next = dashboardLayoutService.removeCard(main.board, cardId);
  if (!next) return false;

  const saveResult = await saveMainDashboard({ ...main, board: next });
  return saveResult.isOk();
}

async function resizeCardToGridSize(cardId: string, size: { w: number; h: number }): Promise<{ ok: boolean }> {
  const read = await readMainDashboard();
  if (read.isErr() || !read.value) return { ok: false };
  const main = read.value;

  const next = dashboardLayoutService.resizeCard(main.board, cardId, size);
  if (!next) return { ok: false };
  if (next === main.board) return { ok: true };

  const saveResult = await saveMainDashboard({ ...main, board: next });
  return { ok: saveResult.isOk() };
}

async function arrangeCards(positions: readonly { i: string; x: number; y: number }[]): Promise<boolean> {
  const read = await readMainDashboard();
  if (read.isErr() || !read.value) return false;
  const main = read.value;

  const next = dashboardLayoutService.arrangeCards(main.board, positions);
  if (next === main.board) return false;

  const saveResult = await saveMainDashboard({ ...main, board: next });
  return saveResult.isOk();
}

async function cleanUpCards(): Promise<boolean> {
  const read = await readMainDashboard();
  if (read.isErr() || !read.value) return false;
  const main = read.value;

  const next = dashboardLayoutService.cleanUpCards(main.board);
  if (next === main.board) return false;

  const saveResult = await saveMainDashboard({ ...main, board: next });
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
