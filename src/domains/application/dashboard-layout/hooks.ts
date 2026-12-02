import { useRead } from '@/shared/hooks';

import { dashboardBoardResource } from './resource';
import { dashboardLayoutService } from './service';
import { type DashboardCard } from './types';

const EMPTY_CARDS: DashboardCard[] = [];

export const useDashboardCards = () => useRead(dashboardBoardResource, { params: {}, defaultValue: EMPTY_CARDS });

const EMPTY_FAVORITES: ReadonlySet<string> = new Set();

// Live set of product base names in the Favorites folder. Reads the shared
// board resource, so a membership check (e.g. the product actions menu)
// rides the same cached subscription as the dashboard grid rather than opening
// its own subscription to the `dashboardLayouts` table.
export const useFavoriteProductIds = () => {
  return useRead(dashboardBoardResource, {
    params: {},
    defaultValue: EMPTY_FAVORITES,
    map: dashboardLayoutService.favoriteProductIds,
  });
};

const EMPTY_PRODUCT_IDS: string[] = [];

// Every product placed on the dashboard — the input-routing context set for the
// dashboard screen. Rides the same cached board subscription as the grid
// rather than opening its own. Folder items mix product base names with native
// grid ids, so the caller intersects this with the products it knows.
export const useDashboardProductIds = () => {
  return useRead(dashboardBoardResource, {
    params: {},
    defaultValue: EMPTY_PRODUCT_IDS,
    map: dashboardLayoutService.placedProductIds,
  });
};
