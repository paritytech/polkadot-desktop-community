import {
  type DragEndEvent,
  type DragStartEvent,
  DndContext,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import { SortableContext, arrayMove, horizontalListSortingStrategy } from '@dnd-kit/sortable';
import { useRef, useState } from 'react';

import { ContextMenu, DropdownMenu, IconButton } from '@/shared/components';
import { useElementSize } from '@/shared/hooks';
import { ArrowUpRightIcon, EllipsisIcon, TrashIcon } from '@/shared/icons';
import { TEST_IDS } from '@/shared/test-ids';
import { useTranslation } from '@/shared/translation';
import { cnTw } from '@/shared/utils';
import { dashboardLayoutService, favoritesUseCase } from '@/domains/application';
import { openFavoriteItemSideEffect, openFavoritesSideEffect } from '../../di';

import { FavoriteItemContent } from './FavoriteItemContent';
import { SortableFavorite } from './SortableFavorite';

// The slot arithmetic mirrors the markup: TILE MUST change with the `w-24` tiles
// (`FavoriteTile` and the View more tile) and GAP with the line's `gap-8`.
const TILE = 96;
const GAP = 32;

// A dropped order, held until the favourites re-emit. Without it dnd-kit releases
// the transform on drop and the tile snaps back until the write round-trips.
type PendingOrder = {
  from: string;
  order: string[];
};

type FavoriteItemProps = {
  itemId: string;
  isDragging: boolean;
  isMenuOpen: boolean;
  onMenuOpenChange: (itemId: string, open: boolean) => void;
  onOpen: (itemId: string) => void;
};

const FavoriteItem = ({ itemId, isDragging, isMenuOpen, onMenuOpenChange, onOpen }: FavoriteItemProps) => {
  const { t } = useTranslation();

  const handleOpen = () => {
    onOpen(itemId);
  };

  const handleRemove = () => {
    void favoritesUseCase.removeFromFavorites(itemId);
  };

  return (
    <ContextMenu.Root>
      <ContextMenu.Trigger asChild>
        <div className="group/favorite relative">
          <button
            type="button"
            data-testid={TEST_IDS.dashboardFavoriteIcon}
            className="flex pressable cursor-pointer rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-chrome-focus"
            data-no-app-focus
            onClick={handleOpen}
          >
            <FavoriteItemContent itemId={itemId} />
          </button>

          <DropdownMenu.Root open={isMenuOpen} onOpenChange={open => onMenuOpenChange(itemId, open)}>
            <span
              className={cnTw(
                'absolute end-1 top-0 flex transition-opacity motion-reduce:transition-none',
                isMenuOpen && 'opacity-100',
                !isMenuOpen && (isDragging ? 'opacity-0' : 'opacity-0 group-hover/favorite:opacity-100 focus-within:opacity-100'),
              )}
            >
              <DropdownMenu.Trigger asChild>
                <IconButton
                  size="sm"
                  variant="raised"
                  label={t('common.action.moreDetails')}
                  data-testid={TEST_IDS.dashboardFavoriteMenuTrigger}
                >
                  <EllipsisIcon />
                </IconButton>
              </DropdownMenu.Trigger>
            </span>
            <DropdownMenu.Content align="end">
              <div className="w-52.5">
                <DropdownMenu.Item variant="danger" data-testid={TEST_IDS.dashboardFavoriteRemove} onSelect={handleRemove}>
                  <TrashIcon className="size-4" />
                  <span className="flex-1">{t('feature.dashboard.favorites.removeProduct')}</span>
                </DropdownMenu.Item>
              </div>
            </DropdownMenu.Content>
          </DropdownMenu.Root>
        </div>
      </ContextMenu.Trigger>
      <ContextMenu.Content>
        <div className="w-52.5">
          <ContextMenu.Item variant="danger" data-testid={TEST_IDS.dashboardFavoriteRemove} onSelect={handleRemove}>
            <TrashIcon className="size-4" />
            <span className="flex-1">{t('feature.dashboard.favorites.removeProduct')}</span>
          </ContextMenu.Item>
        </div>
      </ContextMenu.Content>
    </ContextMenu.Root>
  );
};

// Not draggable or removable: it stands for the favourites the line has no slot for.
const ViewMoreTile = () => {
  const { t } = useTranslation();

  const handleOpen = () => {
    void openFavoritesSideEffect.apply(undefined);
  };

  return (
    <button
      type="button"
      data-testid={TEST_IDS.dashboardFavoritesViewMore}
      className="flex w-24 pressable cursor-pointer flex-col items-center gap-2 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-chrome-focus"
      data-no-app-focus
      onClick={handleOpen}
    >
      <span className="flex size-11 items-center justify-center">
        <ArrowUpRightIcon className="size-6 text-chrome-text" />
      </span>
      <span className="max-w-full truncate text-xs text-chrome-text">{t('feature.dashboard.favorites.viewMore')}</span>
    </button>
  );
};

type Props = {
  ids: string[];
};

// One line of favourite tiles, as many as the measured width holds. On overflow the
// last slot is "View more"; the favourites behind it stay saved and keep their slots.
export const FavoritesLine = ({ ids }: Props) => {
  const { ref, width } = useElementSize<HTMLDivElement>();
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [pending, setPending] = useState<PendingOrder | null>(null);
  const suppressOpenRef = useRef(false);

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  // Width 0 is the line before its first measurement: no tiles, so no lone "View more" flashes. The line's
  // `min-h-17` holds one tile's height meanwhile, so the grid's header keeps its height and the widgets don't re-fit.
  const isMeasured = width > 0;
  const slots = Math.max(1, Math.floor((width + GAP) / (TILE + GAP)));
  const { visibleCount, hasViewMore } = dashboardLayoutService.getFavoritesDisplay(ids.length, slots);
  const visibleIds = isMeasured ? ids.slice(0, visibleCount) : [];
  const liveKey = visibleIds.join('\n');

  if (pending && pending.from !== liveKey) {
    setPending(null);
  }
  const order = pending?.from === liveKey ? pending.order : visibleIds;

  const handleMenuOpenChange = (itemId: string, open: boolean) => {
    setOpenMenuId(current => (open ? itemId : current === itemId ? null : current));
  };

  const handleOpen = (itemId: string) => {
    if (suppressOpenRef.current) return;
    void openFavoriteItemSideEffect.apply({ itemId });
  };

  // The click that ends a drag lands after the drop; the open stays suppressed until it has passed.
  const releaseOpen = () => {
    setDraggingId(null);
    setTimeout(() => {
      suppressOpenRef.current = false;
    }, 0);
  };

  const handleDragStart = ({ active }: DragStartEvent) => {
    suppressOpenRef.current = true;
    setDraggingId(String(active.id));
    setOpenMenuId(null);
  };

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    releaseOpen();
    if (!over || active.id === over.id) return;

    const oldIndex = order.indexOf(String(active.id));
    const newIndex = order.indexOf(String(over.id));
    if (oldIndex < 0 || newIndex < 0) return;

    const next = arrayMove(order, oldIndex, newIndex);
    setPending({ from: liveKey, order: next });
    void favoritesUseCase.reorderFavorites(next).then(saved => {
      if (saved) return;
      setPending(current => (current?.order === next ? null : current));
    });
  };

  return (
    <div ref={ref} className="flex min-h-17 w-full justify-center gap-8">
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
        onDragCancel={releaseOpen}
      >
        <SortableContext items={order} strategy={horizontalListSortingStrategy}>
          {order.map(itemId => (
            <SortableFavorite key={itemId} itemId={itemId}>
              <FavoriteItem
                itemId={itemId}
                isDragging={draggingId === itemId}
                isMenuOpen={openMenuId === itemId}
                onMenuOpenChange={handleMenuOpenChange}
                onOpen={handleOpen}
              />
            </SortableFavorite>
          ))}
        </SortableContext>
      </DndContext>
      {isMeasured && hasViewMore ? <ViewMoreTile /> : null}
    </div>
  );
};
