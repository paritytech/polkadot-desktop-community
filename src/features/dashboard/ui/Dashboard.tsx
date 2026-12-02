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

  const handleCleanUpCards = useCallback(() => {
    cleanUpCards();
  }, [cleanUpCards]);

  if (!fulfilled && !error) {
    return <PageLoadingState />;
  }

  const addWidgetModal = (
    <AddWidgetModalDb
      dashboardPages={[cards]}
      favoriteProductIds={favoriteProductIds}
      isOpen={isAddModalOpen}
      onClose={closeAddModal}
      onNavigateToDashboardPage={closeAddModal}
    />
  );

  if (error || cards.length === 0) {
    return (
      <DashboardContextMenu showCleanup={false} onAddWidget={openAddModal} onCleanup={handleCleanUpCards}>
        <div className="flex h-full min-h-0 flex-col">
          <div className="min-h-0 flex-1">
            <EmptyDashboardView onAddWidget={openAddModal} />
          </div>

          <DashboardToolbar onAddWidget={openAddModal} />

          {addWidgetModal}
        </div>
      </DashboardContextMenu>
    );
  }

  return (
    <DashboardContextMenu showCleanup onAddWidget={openAddModal} onCleanup={handleCleanUpCards}>
      <div className="flex h-full min-h-0 flex-col">
        <div className="flex min-h-0 flex-1 flex-col">
          <DashboardGrid
            layout={cards}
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
                    isActivePage
                    onMenuOpenChange={handleMenuOpenChange}
                    onResizeCard={handleResizeCard}
                    onRemoveCard={handleRemoveCard}
                    onCleanupCards={handleCleanUpCards}
                  />
                </div>
              );
            })}
          </DashboardGrid>
        </div>

        <DashboardToolbar onAddWidget={openAddModal} />

        {addWidgetModal}
      </div>
    </DashboardContextMenu>
  );
};
