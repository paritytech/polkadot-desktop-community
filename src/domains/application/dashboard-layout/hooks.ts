import { useRead } from '@/shared/hooks';

import { mainDashboardResource } from './resource';
import { dashboardLayoutService } from './service';
import { type DashboardCard } from './types';

const EMPTY_CARDS: DashboardCard[] = [];

export const useDashboardCards = () =>
  useRead(mainDashboardResource, { params: {}, defaultValue: EMPTY_CARDS, map: main => main.board });

const EMPTY_FAVORITES: ReadonlySet<string> = new Set();

// Live set of the ids in the row's favourites list. Reads the shared main
// dashboard resource, so a membership check (e.g. the product actions menu)
// rides the same cached subscription as the dashboard grid rather than opening
// its own subscription to the `dashboardLayouts` table.
export const useFavoriteProductIds = () => {
  return useRead(mainDashboardResource, {
    params: {},
    defaultValue: EMPTY_FAVORITES,
    map: (main): ReadonlySet<string> => new Set(main.favorites),
  });
};

const EMPTY_PRODUCT_IDS: string[] = [];

// Every product placed on the dashboard — the input-routing context set for the
// dashboard screen. Rides the same cached subscription as the grid rather than
// opening its own. The favourites list mixes product base names with native ids,
// so the caller intersects this with the products it knows.
export const useDashboardProductIds = () => {
  return useRead(mainDashboardResource, {
    params: {},
    defaultValue: EMPTY_PRODUCT_IDS,
    map: dashboardLayoutService.placedProductIds,
  });
};
