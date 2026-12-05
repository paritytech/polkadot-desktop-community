import 'react-resizable/css/styles.css';

import { useCallback, useEffect, useState } from 'react';

import { DashboardGrid } from '@/shared/components';
import {
  type DashboardCard,
  MAX_WIDGET_HEIGHT,
  useArrangeCards,
  useCleanUpCards,
  useDashboardCards,
  useFavoriteProductIds,
  useRemoveCard,
  useResizeCard,
} from '@/domains/application';
import { DEFAULT_MARGIN, DEFAULT_ROW_HEIGHT } from '../constants';
import { type WidgetSize } from '../types';

import { AddWidgetModalDb } from './AddWidgetModalDb';
import { CardRenderer } from './CardRenderer';
import { DashboardContextMenu } from './DashboardContextMenu';
import { DashboardToolbar } from './DashboardToolbar';
import { EmptyDashboardView } from './EmptyDashboardView';
import { FavoritesRow } from './favorites/FavoritesRow';

import { PageLoadingState } from '@/PageLoadingState';

export const Dashboard = () => {
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  const { data: cards, fulfilled, error } = useDashboardCards();
  const { data: favoriteProductIds } = useFavoriteProductIds();
  const { removeCard } = useRemoveCard();
  const { resizeCard } = useResizeCard();
  const { arrangeCards } = useArrangeCards();
  const { cleanUpCards } = useCleanUpCards();

  useEffect(() => {
    if (error) {
      console.error('Failed to read the dashboard board', error);
    }
  }, [error]);

  const openAddModal = useCallback(() => {
    setIsAddModalOpen(true);
  }, []);

  const closeAddModal = useCallback(() => {
    setIsAddModalOpen(false);
  }, []);

  const handleMenuOpenChange = useCallback((menuId: string, open: boolean) => {
    setOpenMenuId(prevOpenMenuId => {
      if (open) {
        return menuId;
      }

      if (prevOpenMenuId === menuId) {
        return null;
      }

      return prevOpenMenuId;
    });
  }, []);

  const handleResizeCard = useCallback(
    (card: DashboardCard, size: WidgetSize) => {
      resizeCard(card.i, size);
    },
    [resizeCard],
  );

  const handleRemoveCard = useCallback(
    (card: DashboardCard) => {
      removeCard(card.i);
    },
    [removeCard],
  );

  if (!fulfilled && !error) {
    return <PageLoadingState />;
  }

  const isEmpty = Boolean(error) || cards.length === 0;

  // The toolbar and the modal keep one place in the tree whether the board is empty or not: the board getting its
  // first card (the first-run seed, or an add from the open modal) would otherwise remount the open modal and drop its
  // search and selection.
  return (
    <DashboardContextMenu showCleanup={!isEmpty} onAddWidget={openAddModal} onCleanup={cleanUpCards}>
      <div className="flex h-full min-h-0 flex-col">
        {isEmpty ? (
          <div className="flex min-h-0 flex-1 flex-col">
            <FavoritesRow />

            <div className="min-h-0 flex-1">
              <EmptyDashboardView onAddWidget={openAddModal} />
            </div>
          </div>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col">
            <DashboardGrid
              layout={cards}
              header={<FavoritesRow />}
              rowHeight={DEFAULT_ROW_HEIGHT}
              margin={DEFAULT_MARGIN}
              fitRows={MAX_WIDGET_HEIGHT}
              onLayoutChange={arrangeCards}
            >
              {cards.map(card => {
                const menuId = `card:${card.i}`;

                return (
                  <div key={card.i} className="h-full">
                    <CardRenderer
                      card={card}
                      menuId={menuId}
                      isMenuOpen={openMenuId === menuId}
                      onMenuOpenChange={handleMenuOpenChange}
                      onResizeCard={handleResizeCard}
                      onRemoveCard={handleRemoveCard}
                      onCleanupCards={cleanUpCards}
                    />
                  </div>
                );
              })}
            </DashboardGrid>
          </div>
        )}

        <DashboardToolbar onAddWidget={openAddModal} />

        <AddWidgetModalDb
          dashboardCards={cards}
          favoriteProductIds={favoriteProductIds}
          isOpen={isAddModalOpen}
          onClose={closeAddModal}
          onViewDashboard={closeAddModal}
        />
      </div>
    </DashboardContextMenu>
  );
};
