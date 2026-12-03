import { createFeature } from '@/shared/feature';

/**
 * The Pocket feature: the dialog that adds a card to the collection.
 *
 * Injects nothing today, since `PocketLinkBinding` is mounted by the app route.
 */
export const pocketFeature = createFeature({
  name: 'product/pocket',
});
