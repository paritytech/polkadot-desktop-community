import { useRef } from 'react';

import { toast, useConfirmation } from '@/shared/components';
import { useSideEffect } from '@/shared/di';
import { useTranslation } from '@/shared/translation';
import { type PocketLink, pocketUseCase } from '@/domains/product';
import { openPocketLinkSideEffect } from '../di';
import { pocketPopoverOpen, pocketPopoverTargetCard } from '../state/pocketPopover';

import { AddPocketCardDialog } from './AddPocketCardDialog';

/**
 * Turns every Pocket link the app receives into the Pocket popover (the bare link, or at the card an add link names
 * when it is already in the collection), the approval dialog (an add link to a new card), or a toast saying why there
 * is none. Renders nothing.
 */
export const PocketLinkBinding = () => {
  const { t } = useTranslation();
  const confirm = useConfirmation();
  const latestLink = useRef(0);

  const openLink = async (link: PocketLink) => {
    if (link.action === 'unsupported') {
      toast.error({ title: t('feature.pocket.link.unsupported') });
      return;
    }

    latestLink.current += 1;
    if (link.action === 'collection') {
      pocketPopoverOpen.set(true);
      return;
    }

    const sequence = latestLink.current;
    const outcome = await pocketUseCase.offerCard(link);
    // A later link replaces an earlier one (design D5), so a slow older offer must not replace a newer dialog or toast.
    if (sequence !== latestLink.current) return;

    switch (outcome.status) {
      case 'offered':
        // One fixed id: a second add link replaces the open dialog, and `useConfirmation` rejects the replaced one,
        // so its late `resolve` (a write that finishes after a replacement) settles nothing: an already-settled promise ignores a late `resolve`.
        void confirm<void>('pocket-add-card', ({ resolve }) => (
          <AddPocketCardDialog offer={outcome.offer} onClose={() => resolve()} />
        )).catch(() => {});
        break;
      case 'present':
        pocketPopoverTargetCard.set({ productId: outcome.productId, cardId: outcome.cardId });
        pocketPopoverOpen.set(true);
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
