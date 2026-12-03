import { TEST_IDS } from '@/shared/test-ids';
import { useFavoriteProductIds } from '@/domains/application';

import { FavoritesLine } from './FavoritesLine';

// The favourites above the board. On a board with widgets it is the grid's header, so it scrolls with them.
// The line mounts only with favourites, so the element it measures is attached on mount.
export const FavoritesRow = () => {
  const { data: favoriteIds } = useFavoriteProductIds();
  const ids = [...favoriteIds];

  if (ids.length === 0) return null;

  return (
    <div data-testid={TEST_IDS.dashboardFavoritesRow} className="w-full shrink-0 px-4 pt-16 pb-8">
      <FavoritesLine ids={ids} />
    </div>
  );
};
