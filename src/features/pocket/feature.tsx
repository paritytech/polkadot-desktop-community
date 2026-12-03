import { Sidebar } from '@/shared/components';
import { createFeature } from '@/shared/feature';
import { WalletCardsIcon } from '@/shared/icons';
import { useTranslation } from '@/shared/translation';
import { topBarCenterLeadingSlot } from '@/features/app-shell';
import { settingsDevelopmentNavSlot } from '@/features/settings';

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

pocketFeature.inject(settingsDevelopmentNavSlot, {
  order: 1,
  render: () => {
    const { t } = useTranslation();

    return (
      <Sidebar.Item icon={<WalletCardsIcon />} to="/settings/development/pocket">
        {t('feature.pocket.facePreview.navTitle')}
      </Sidebar.Item>
    );
  },
});
