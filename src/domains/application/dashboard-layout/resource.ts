import { type ResultAsync } from 'neverthrow';
import { map, of } from 'rxjs';

import { createStreamResource } from '@/shared/resource';

import { dashboardLayoutDb } from './repository';
import { dashboardLayoutService } from './service';
import { type MainDashboardLayoutSnapshot } from './types';
import { type DashboardCard, type DashboardLayout } from './types';

// Live snapshot of the main dashboard layout. A single liveQuery subscription
// (shareReplay + refCount) backs every consumer — the dashboard grid, the
// favorites menu, anything that reads the layout — instead of each opening its
// own subscription to the same row. Hooks bind here via `useRead`; the
// `dashboardLayouts` table is never touched from a hook directly.
export const mainDashboardLayoutResource = createStreamResource({
  key: () => 'main',
})
  .subscribe<MainDashboardLayoutSnapshot | null>(() => dashboardLayoutDb.subscribeToMain())
  .mock(() => of(null))
  .cache<MainDashboardLayoutSnapshot | null>({
    initial: null,
    map: (_, snapshot) => snapshot,
  })
  .build();

const EMPTY_BOARD: DashboardCard[] = [];

// The main dashboard's board, live: a row saved before the board has its pages
// stacked into one, and every read is normalised and packed. No row reads as an
// empty board.
export const dashboardBoardResource = createStreamResource({
  key: () => 'main',
})
  .subscribe<DashboardCard[]>(() =>
    dashboardLayoutDb
      .subscribeToMainStored()
      .pipe(map(stored => (stored ? dashboardLayoutService.boardFromStored(stored) : EMPTY_BOARD))),
  )
  .mock(() => of(EMPTY_BOARD))
  .cache<DashboardCard[]>({
    initial: EMPTY_BOARD,
    map: (_, cards) => cards,
  })
  .build();

// A use case reads the board fresh from the table, not from the live cache: a
// read-modify-write on the cached value would drop a write that has landed but
// not yet re-emitted. `null` means no row was ever stored, unlike an emptied board.
export function readMainBoard(): ResultAsync<DashboardCard[] | null, Error> {
  return dashboardLayoutDb.getMainStored().map(stored => (stored ? dashboardLayoutService.boardFromStored(stored) : null));
}

export function saveMainBoard(cards: DashboardCard[]): ResultAsync<void, Error> {
  return dashboardLayoutDb.saveMainCards(cards);
}

// Writes to the main layout. Co-located with the resource so every access to
// the `dashboardLayouts` table flows through this module; the resource's
// liveQuery re-emits after each write, keeping readers in sync. Consumed by
// hooks (and use cases) — never by reaching into `repository.ts` from a hook.
export function saveMainLayout(pages: DashboardCard[][], activePageIndex?: number): ResultAsync<DashboardLayout, Error> {
  return dashboardLayoutDb.saveMainPages(pages, activePageIndex);
}

export function saveMainActivePage(activePageIndex: number): ResultAsync<number, Error> {
  return dashboardLayoutDb.saveMainActivePageIndex(activePageIndex);
}
