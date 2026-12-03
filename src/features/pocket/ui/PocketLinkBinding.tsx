import { toast, useConfirmation } from '@/shared/components';
import { useSideEffect } from '@/shared/di';
import { useTranslation } from '@/shared/translation';
import { type PocketLink, pocketUseCase } from '@/domains/product';
import { openPocketLinkSideEffect } from '../di';

import { AddPocketCardDialog } from './AddPocketCardDialog';

/**
 * Turns every Pocket link the app receives into the approval dialog, or a toast saying why there is none.
 * Renders nothing.
 */
export const PocketLinkBinding = () => {
  const { t } = useTranslation();
  const confirm = useConfirmation();

  const openLink = async (link: PocketLink) => {
    if (link.action === 'unsupported') {
      toast.error({ title: t('feature.pocket.link.unsupported') });
      return;
    }

    const outcome = await pocketUseCase.offerCard(link);

    switch (outcome.status) {
      case 'offered':
        // One fixed id: a second add link replaces the open dialog, and `useConfirmation` rejects the replaced one,
        // so its late `resolve` (a write that finishes after a cancel or a replacement) settles nothing.
        void confirm<void>('pocket-add-card', ({ resolve }) => (
          <AddPocketCardDialog offer={outcome.offer} onClose={() => resolve()} />
        )).catch(() => {});
        break;
      case 'present':
        toast.info({ title: t('feature.pocket.link.present') });
        break;
      case 'unknown-product':
        toast.error({ title: t('feature.pocket.link.unknownProduct') });
        break;
      case 'no-cards':
        toast.error({ title: t('feature.pocket.link.noCards', { product: outcome.productName }) });
        break;
      case 'unknown-card':
        toast.error({
          title: t('feature.pocket.link.unknownCard', { product: outcome.productName, card: outcome.cardId }),
        });
        break;
      case 'preview-unavailable':
        toast.error({ title: t('feature.pocket.link.previewUnavailable') });
        break;
    }
  };

  useSideEffect(openPocketLinkSideEffect, link =>
    openLink(link).catch((error: unknown) => {
      console.warn('[pocket] could not open a Pocket link', error);
      toast.error({ title: t('feature.pocket.link.failed') });
    }),
  );

  return null;
};
