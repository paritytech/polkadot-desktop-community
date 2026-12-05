import { useCallback, useEffect } from 'react';

import { Button, EmptyState } from '@/shared/components';
import { TriangleExclamationPointIcon, WalletCardsIcon } from '@/shared/icons';
import { useTranslation } from '@/shared/translation';
import { cnTw } from '@/shared/utils';
import { type PocketCardEntry, usePocketCards } from '@/domains/product';

import { PocketCardItem } from './PocketCardItem';

type Props = {
  /** Draws every card without its rail (`PocketCardItem`'s `readOnly`). */
  readOnly?: boolean;
  targetCard?: Nullable<Pick<PocketCardEntry, 'productId' | 'cardId'>>;
  onTargetDone?: VoidFunction;
};

export const PocketCardList = ({ readOnly, targetCard, onTargetDone }: Props) => {
  const { t } = useTranslation();
  const { data: entries, error, fulfilled, refresh } = usePocketCards();

  const isTarget = (entry: PocketCardEntry) =>
    !!targetCard && entry.productId === targetCard.productId && entry.cardId === targetCard.cardId;
  const holdsTarget = entries.some(isTarget);

  // Stable, so React calls it once when the target card's element attaches, not on every render.
  const scrollToTarget = useCallback(
    (element: HTMLDivElement | null) => {
      if (!element) return;

      element.scrollIntoView({ block: 'start' });
      onTargetDone?.();
    },
    [onTargetDone],
  );

  useEffect(() => {
    if (!targetCard) return;
    if (error || (fulfilled && !holdsTarget)) onTargetDone?.();
  }, [targetCard, error, fulfilled, holdsTarget, onTargetDone]);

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
    <div className={cnTw('flex flex-col gap-3 ps-3 pb-3', readOnly ? 'pe-3' : 'pe-2')}>
      {entries.map(entry => (
        <div key={`${entry.productId}/${entry.cardId}`} ref={isTarget(entry) ? scrollToTarget : undefined}>
          <PocketCardItem entry={entry} readOnly={readOnly} />
        </div>
      ))}
    </div>
  );
};
