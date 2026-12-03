import { createFeature } from '@/shared/feature';
import { persistentSlot } from '@/features/app-shell';
import { tabContentSlot } from '@/features/browser';

import { FAVORITES } from './tabs';
import { AddToFavoritesDialogHost } from './ui/AddToFavoritesDialogHost';
import { FavoritesOpenBinding } from './ui/FavoritesOpenBinding';
import { FavoritesTabBinding } from './ui/FavoritesTabBinding';
import { FavoritesTabContent } from './ui/FavoritesTabContent';

export const favoritesFeature = createFeature({
  name: 'application/favorites',
});

// System-tab wiring (mirrors chat): the Favorites SPA opens as a browser tab that
// shows in the tab strip. The content chip is keyed on the tab type;
// the route↔tab binding keeps the strip in sync with `/favorites`.
favoritesFeature.inject(tabContentSlot, ({ tab, isActive }) =>
  tab.type === FAVORITES ? <FavoritesTabContent isActive={isActive} /> : null,
);
favoritesFeature.inject(persistentSlot, () => <FavoritesTabBinding />);
favoritesFeature.inject(persistentSlot, () => <FavoritesOpenBinding />);

// Mounted persistently rather than inside the SPA: the Add to Favorites
// flows can open it while the Favorites tab is closed.
favoritesFeature.inject(persistentSlot, () => <AddToFavoritesDialogHost />);
