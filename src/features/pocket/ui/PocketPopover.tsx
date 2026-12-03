import { type PropsWithChildren, useCallback } from 'react';

import { DismissOverlay, Popover, SurfaceHeader } from '@/shared/components';
import { useCloseOnWindowLeave } from '@/shared/hooks';
import { WalletCardsIcon } from '@/shared/icons';
import { useRxState } from '@/shared/rxstate';
import { TEST_IDS } from '@/shared/test-ids';
import { useTranslation } from '@/shared/translation';
import { pocketPopoverOpen, pocketPopoverTargetCard } from '../state/pocketPopover';

import { PocketCardList } from './PocketCardList';

export const PocketPopover = ({ children }: PropsWithChildren) => {
  const { t } = useTranslation();
  const [open, setOpen] = useRxState(pocketPopoverOpen);
  const [targetCard, setTargetCard] = useRxState(pocketPopoverTargetCard);

  const clearTarget = useCallback(() => setTargetCard(null), [setTargetCard]);

  const changeOpen = (next: boolean) => {
    setOpen(next);
    if (!next) clearTarget();
  };

  const close = () => changeOpen(false);

  useCloseOnWindowLeave(open, close);

  return (
    <Popover.Root open={open} onOpenChange={changeOpen}>
      <DismissOverlay open={open} testId={TEST_IDS.dismissOverlay} onDismiss={close} />
      <Popover.Trigger asChild>{children}</Popover.Trigger>
      <Popover.Content>
        <Popover.Panel data-testid={TEST_IDS.pocketPopover} width="lg">
          <Popover.PanelScroll>
            <SurfaceHeader.Root inset="bar" sticky>
              <SurfaceHeader.Icon>
                <WalletCardsIcon />
              </SurfaceHeader.Icon>
              <SurfaceHeader.Title>{t('feature.pocket.popover.title')}</SurfaceHeader.Title>
            </SurfaceHeader.Root>
            <PocketCardList targetCard={targetCard} onTargetDone={clearTarget} />
          </Popover.PanelScroll>
        </Popover.Panel>
      </Popover.Content>
    </Popover.Root>
  );
};
