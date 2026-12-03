import { createFeature } from '@/shared/feature';
import { topBarCenterLeadingSlot } from '@/features/app-shell';

import { PocketHeaderButton } from './ui/PocketHeaderButton';

/**
 * The Pocket feature: the top-bar popover listing the collection and the dialog that adds a card.
 *
 * `PocketLinkBinding` is mounted by the app route.
 */
export const pocketFeature = createFeature({
  name: 'product/pocket',
});

pocketFeature.inject(topBarCenterLeadingSlot, {
  order: 1,
  render: () => <PocketHeaderButton />,
});
