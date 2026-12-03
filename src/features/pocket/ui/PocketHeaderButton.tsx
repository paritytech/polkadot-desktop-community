import { IconButton } from '@/shared/components';
import { WalletCardsIcon } from '@/shared/icons';
import { TEST_IDS } from '@/shared/test-ids';
import { useTranslation } from '@/shared/translation';

import { PocketPopover } from './PocketPopover';

export const PocketHeaderButton = () => {
  const { t } = useTranslation();

  return (
    <PocketPopover>
      <IconButton label={t('feature.pocket.popover.title')} data-testid={TEST_IDS.pocketButton}>
        <WalletCardsIcon className="size-4" />
      </IconButton>
    </PocketPopover>
  );
};
