import { memo, useCallback } from 'react';

import { useTransformer } from '@/shared/di';
import { type DashboardCard } from '@/domains/application';
import { dashboardCardContentTransformer } from '../di';
import { type WidgetSize } from '../types';

type Props = {
  card: DashboardCard;
  menuId: string;
  isMenuOpen: boolean;
  isActivePage: boolean;
  onMenuOpenChange: (menuId: string, open: boolean) => void;
  onResizeCard: (card: DashboardCard, size: WidgetSize) => void;
  onRemoveCard: (card: DashboardCard) => void;
  onCleanupCards: VoidFunction;
};

// Dispatches a card to its registered content handler via the transformer.
// Returns `null` when no handler matches (unknown payload.kind).
export const CardRenderer = memo(
  ({ card, menuId, isMenuOpen, isActivePage, onMenuOpenChange, onResizeCard, onRemoveCard, onCleanupCards }: Props) => {
    const resize = useCallback(
      (size: WidgetSize) => {
        if (isActivePage) onResizeCard(card, size);
      },
      [card, isActivePage, onResizeCard],
    );

    const remove = useCallback(() => {
      if (isActivePage) onRemoveCard(card);
    }, [card, isActivePage, onRemoveCard]);

    const node = useTransformer(dashboardCardContentTransformer, {
      card,
      menuId,
      isMenuOpen,
      isActivePage,
      width: card.w,
      height: card.h,
      onMenuOpenChange,
      onResizeCard: resize,
      onRemoveCard: remove,
      onCleanupCards,
    });

    return node ?? null;
  },
);
