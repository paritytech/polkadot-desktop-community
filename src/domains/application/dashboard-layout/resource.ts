import { type ResultAsync } from 'neverthrow';
import { map, of } from 'rxjs';

import { createStreamResource } from '@/shared/resource';

import { dashboardLayoutDb } from './repository';
import { dashboardLayoutService } from './service';
import { type MainDashboard } from './types';

const EMPTY_MAIN: MainDashboard = { board: [], favorites: [] };

// The main dashboard, live: a row saved before the board has its pages stacked
// into one, every board read is normalised and packed, and the favourites of a
// row saved before they left the board are lifted out of its folder cards. No
// row reads as an empty board with no favourites.
export const mainDashboardResource = createStreamResource({
  key: () => 'main',
})
  .subscribe<MainDashboard>(() =>
    dashboardLayoutDb
      .subscribeToMainStored()
      .pipe(map(stored => (stored ? dashboardLayoutService.mainFromStored(stored) : EMPTY_MAIN))),
  )
  .mock(() => of(EMPTY_MAIN))
  .cache<MainDashboard>({
    initial: EMPTY_MAIN,
    map: (_, main) => main,
  })
  .build();

// A use case reads the row fresh from the table, not from the live cache: a
// read-modify-write on the cached value would drop a write that has landed but
// not yet re-emitted. `null` means no row was ever stored, unlike an emptied board.
export function readMainDashboard(): ResultAsync<MainDashboard | null, Error> {
  return dashboardLayoutDb.getMainStored().map(stored => (stored ? dashboardLayoutService.mainFromStored(stored) : null));
}

export function saveMainDashboard(main: MainDashboard): ResultAsync<void, Error> {
  return dashboardLayoutDb.saveMain(main);
}
