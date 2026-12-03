import { type PropsWithChildren } from 'react';

import { Button, DismissOverlay, EmptyState, Popover, SurfaceHeader } from '@/shared/components';
import { useCloseOnWindowLeave } from '@/shared/hooks';
import { TriangleExclamationPointIcon, WalletCardsIcon } from '@/shared/icons';
import { useRxState } from '@/shared/rxstate';
import { TEST_IDS } from '@/shared/test-ids';
import { useTranslation } from '@/shared/translation';
import { usePocketCards } from '@/domains/product';
import { pocketPopoverOpen } from '../state/pocketPopover';

import { PocketCardItem } from './PocketCardItem';

const PocketCardList = () => {
  const { t } = useTranslation();
  const { data: entries, error, fulfilled, refresh } = usePocketCards();

  if (error) {
    return (
      <EmptyState
        icon={<TriangleExclamationPointIcon />}
        title={t('feature.pocket.popover.loadFailed')}
        action={<Button onClick={refresh}>{t('feature.pocket.popover.retry')}</Button>}
      />
    );
  }

  if (fulfilled && entries.length === 0) {
    return (
      <EmptyState
        icon={<WalletCardsIcon />}
        title={t('feature.pocket.popover.emptyTitle')}
        description={t('feature.pocket.popover.emptyDescription')}
      />
    );
  }

  return (
    <div className="flex flex-col gap-3 px-3 pb-3">
      {entries.map(entry => (
        <PocketCardItem key={`${entry.productId}/${entry.cardId}`} entry={entry} />
      ))}
    </div>
  );
};

export const PocketPopover = ({ children }: PropsWithChildren) => {
  const { t } = useTranslation();
  const [open, setOpen] = useRxState(pocketPopoverOpen);

  const close = () => setOpen(false);

  useCloseOnWindowLeave(open, close);

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <DismissOverlay open={open} testId={TEST_IDS.dismissOverlay} onDismiss={close} />
      <Popover.Trigger asChild>{children}</Popover.Trigger>
      <Popover.Content>
        {/* The radius matches the popover surface's so the sticky header's backdrop blur stays inside its rounded corners. */}
        <div data-testid={TEST_IDS.pocketPopover} className="flex h-136 w-89 flex-col overflow-hidden rounded-surface">
          <div className="flex min-h-0 flex-1 scroll-below-header-12 flex-col overflow-y-auto">
            <SurfaceHeader.Root inset="bar" sticky>
              <SurfaceHeader.Icon>
                <WalletCardsIcon />
              </SurfaceHeader.Icon>
              <SurfaceHeader.Title>{t('feature.pocket.popover.title')}</SurfaceHeader.Title>
            </SurfaceHeader.Root>
            <PocketCardList />
          </div>
        </div>
      </Popover.Content>
    </Popover.Root>
  );
};
