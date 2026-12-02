import { type ResultAsync } from 'neverthrow';
import { map, of } from 'rxjs';

import { createStreamResource } from '@/shared/resource';

import { dashboardLayoutDb } from './repository';
import { dashboardLayoutService } from './service';
import { type DashboardCard } from './types';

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
