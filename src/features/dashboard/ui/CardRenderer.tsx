import { memo, useCallback } from 'react';

import { useTransformer } from '@/shared/di';
import { type DashboardCard } from '@/domains/application';
import { dashboardCardContentTransformer } from '../di';
import { type WidgetSize } from '../types';

type Props = {
  card: DashboardCard;
  menuId: string;
  isMenuOpen: boolean;
  onMenuOpenChange: (menuId: string, open: boolean) => void;
  onResizeCard: (card: DashboardCard, size: WidgetSize) => void;
  onRemoveCard: (card: DashboardCard) => void;
  onCleanupCards: VoidFunction;
};

// Dispatches a card to its registered content handler via the transformer.
// Returns `null` when no handler matches (unknown payload.kind).
export const CardRenderer = memo(
  ({ card, menuId, isMenuOpen, onMenuOpenChange, onResizeCard, onRemoveCard, onCleanupCards }: Props) => {
    const resize = useCallback((size: WidgetSize) => onResizeCard(card, size), [card, onResizeCard]);

    const remove = useCallback(() => onRemoveCard(card), [card, onRemoveCard]);

    const node = useTransformer(dashboardCardContentTransformer, {
      card,
      menuId,
      isMenuOpen,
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
