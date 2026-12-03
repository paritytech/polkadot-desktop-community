import { verticalCompactor } from 'react-grid-layout/core';

import { GRID_COLS } from '@/shared/components';

import {
  CARD_WIDTH,
  DEFAULT_RESIZE_HANDLES,
  HEIGHT_HINT_TO_VARIANT,
  MAX_HEIGHT_HINT,
  MAX_WIDGET_HEIGHT,
  SIZE_VARIANT_ORDER,
  WIDGET_VARIANT_GRID_SIZE,
} from './constants';
import {
  type DashboardCard,
  type DashboardCardLayoutRules,
  type DashboardCardPayload,
  type MainDashboard,
  type StoredMainLayout,
  type WidgetSizeHints,
  type WidgetSizeIconVariant,
  type WidgetSizeSupport,
} from './types';

type LayoutRect = { i: string; x: number; y: number; w: number; h: number };

// Only `mainFromStored` reads a stored folder card, to lift its items into the favourites. The opaque payload also
// permits `kind: 'folder'` without `items`, so the `items` check is what marks a well-formed one.
function isFolderPayload(payload: DashboardCardPayload): payload is DashboardCardPayload & { items: unknown[] } {
  return payload.kind === 'folder' && Array.isArray(payload['items']);
}

function gridRectsOverlap(ax: number, ay: number, aw: number, ah: number, b: LayoutRect): boolean {
  return ax + aw > b.x && b.x + b.w > ax && ay + ah > b.y && b.y + b.h > ay;
}

// Every product on the dashboard: the product widgets of the board in board order,
// then the favourites, each once. Only `product:widget` cards name a product — a
// native card's `i` is a surface id, and emitting it would put a non-product
// identifier on the wire. The favourites are a bare string list that mixes both,
// so callers still have to intersect the result with the products they know.
function placedProductIds(main: MainDashboard): string[] {
  const widgetIds = main.board.filter(card => card.payload.kind === 'product:widget').map(card => card.i);
  return [...new Set([...widgetIds, ...main.favorites])];
}

// A widget's `height` hints are size identifiers, not grid rows: each one names
// a size variant the widget supports, and a hint past a screen is a screen. A
// manifest's `width` and a hint below 1 are not read. Returns an empty array
// when no hint names a variant (e.g. `{ height: [0, 1.5] }`); callers treat that
// as invalid and reject the widget.
function sizeHintsToVariants(hints: WidgetSizeHints): WidgetSizeIconVariant[] {
  const variants = new Set<WidgetSizeIconVariant>();

  for (const height of hints.height) {
    const variant = HEIGHT_HINT_TO_VARIANT[Math.min(height, MAX_HEIGHT_HINT)];
    if (variant) variants.add(variant);
  }

  return SIZE_VARIANT_ORDER.filter(variant => variants.has(variant));
}

// The one reading of a widget's sizes, shared by every place that offers them. Hints
// already at hand win over `pending`, so a cached manifest offers its sizes at once.
function sizeHintsToSupport(hints: Nullable<WidgetSizeHints>, pending: boolean): WidgetSizeSupport {
  if (!hints && pending) return { status: 'pending' };

  const sizes = hints ? sizeHintsToVariants(hints) : [];
  return sizes.length === 0 ? { status: 'unsupported' } : { status: 'supported', sizes };
}

// A widget that is not `supported` keeps the size it was placed with: nothing
// else is known about it yet, or nothing valid ever will be.
function sizeSupportToLayoutRules(support: WidgetSizeSupport): DashboardCardLayoutRules {
  if (support.status !== 'supported') return { lockSizeToCurrent: true };

  // The height bounds come from the footprints of the offered variants, so they
  // never exclude a size the menu lets the user pick.
  const heights = support.sizes.map(variant => WIDGET_VARIANT_GRID_SIZE[variant].h);

  return {
    minH: Math.min(...heights),
    maxH: Math.max(...heights),
    switchableSizes: support.sizes,
  };
}

function getVariantFromHeight(h: number): WidgetSizeIconVariant {
  return SIZE_VARIANT_ORDER.find(variant => WIDGET_VARIANT_GRID_SIZE[variant].h === h) ?? 'small';
}

// How many favourite tiles the favourites row renders in `cap` slots holding `itemCount` favourites, and whether a
// trailing "View more" tile is needed. When the favourites overflow the slots, the last slot is given to "View more"
// (opening the Favorites SPA), so only `cap - 1` are shown.
function getFavoritesDisplay(itemCount: number, cap: number): { visibleCount: number; hasViewMore: boolean } {
  if (itemCount <= cap) return { visibleCount: itemCount, hasViewMore: false };
  return { visibleCount: cap - 1, hasViewMore: true };
}

function hasSamePositions(cards: DashboardCard[], other: DashboardCard[]): boolean {
  return cards.length === other.length && cards.every((card, index) => card.x === other[index]?.x && card.y === other[index]?.y);
}

// Packs with the compactor the grid renders with, so a stored board never differs
// from what the grid shows. `compact` writes `y` on the items it pushes down, so it
// only ever receives copies.
function packCards(cards: DashboardCard[]): DashboardCard[] {
  const packed = verticalCompactor.compact(
    cards.map(card => ({ ...card })),
    GRID_COLS,
  );
  const positions = new Map(packed.map(item => [item.i, item]));
  const next = cards.map(card => {
    const position = positions.get(card.i);
    if (!position || (position.x === card.x && position.y === card.y)) return card;
    return { ...card, x: position.x, y: position.y };
  });
  return hasSamePositions(next, cards) ? cards : next;
}

function firstFreeSpot(cards: readonly DashboardCard[], w: number, h: number): { x: number; y: number } {
  const bottom = cards.reduce((edge, card) => Math.max(edge, card.y + card.h), 0);
  for (let y = 0; y < bottom; y++) {
    for (let x = 0; x <= GRID_COLS - w; x++) {
      if (!cards.some(card => gridRectsOverlap(x, y, w, h, card))) return { x, y };
    }
  }
  return { x: 0, y: bottom };
}

function placeCard(cards: DashboardCard[], card: DashboardCard): DashboardCard[] {
  return packCards([...cards, { ...card, w: CARD_WIDTH, ...firstFreeSpot(cards, CARD_WIDTH, card.h) }]);
}

function resizeCard(cards: DashboardCard[], cardId: string, size: { w: number; h: number }): DashboardCard[] | null {
  const current = cards.find(card => card.i === cardId);
  if (!current) return null;

  const maxH = Math.min(current.maxH ?? MAX_WIDGET_HEIGHT, MAX_WIDGET_HEIGHT);
  const h = Math.max(1, Math.min(size.h, maxH));

  if (current.w === CARD_WIDTH && current.h === h) return cards;

  const resized: DashboardCard = {
    ...current,
    x: Math.max(0, Math.min(current.x, GRID_COLS - CARD_WIDTH)),
    // The requested width is narrowed: every card on the board is one column wide.
    w: CARD_WIDTH,
    h,
    minH: h <= 1 ? 1 : Math.min(current.minH ?? h, h),
  };

  // Fixed first, the resized card pushes its neighbours aside instead of being
  // pushed itself; the free pass then lets it rise into any space it left above.
  const pushed = packCards(cards.map(card => (card.i === cardId ? { ...resized, static: true } : card)));
  return packCards(pushed.map(card => (card.i === cardId ? resized : card)));
}

function removeCard(cards: DashboardCard[], cardId: string): DashboardCard[] | null {
  if (!cards.some(card => card.i === cardId)) return null;
  return packCards(cards.filter(card => card.i !== cardId));
}

function arrangeCards(cards: DashboardCard[], positions: readonly { i: string; x: number; y: number }[]): DashboardCard[] {
  const positionById = new Map(positions.map(position => [position.i, position]));
  const arranged = cards.map(card => {
    const position = positionById.get(card.i);
    if (!position || (position.x === card.x && position.y === card.y)) return card;
    return { ...card, x: position.x, y: position.y };
  });
  const packed = packCards(arranged);
  return hasSamePositions(packed, cards) ? cards : packed;
}

function cleanUpCards(cards: DashboardCard[]): DashboardCard[] {
  const placed: DashboardCard[] = [];
  for (const card of [...cards].sort((a, b) => a.y - b.y || a.x - b.x)) {
    placed.push({ ...card, ...firstFreeSpot(placed, card.w, card.h) });
  }
  const cleaned = packCards(placed);
  const byId = new Map(cleaned.map(card => [card.i, card]));
  const next = cards.map(card => byId.get(card.i) ?? card);
  return hasSamePositions(next, cards) ? cards : next;
}

function stackLegacyPages(pages: DashboardCard[][]): DashboardCard[] {
  const cards: DashboardCard[] = [];
  let offset = 0;
  for (const page of pages) {
    cards.push(...page.map(card => ({ ...card, y: card.y + offset })));
    offset += page.reduce((bottom, card) => Math.max(bottom, card.y + card.h), 0);
  }
  return cards;
}

// Stacked legacy pages can hold the same card id twice; `packCards` keys on `i`, so a
// repeat would overlap the card it repeats.
function dropRepeatedIds(cards: DashboardCard[]): DashboardCard[] {
  const seen = new Set<string>();
  return cards.filter(card => {
    if (seen.has(card.i)) return false;
    seen.add(card.i);
    return true;
  });
}

function clampBoardCard(card: DashboardCard): DashboardCard {
  const h = Math.max(card.minH ?? 1, Math.min(card.h, card.maxH ?? MAX_WIDGET_HEIGHT, MAX_WIDGET_HEIGHT));
  const x = Math.max(0, Math.min(card.x, GRID_COLS - CARD_WIDTH));
  const y = Math.max(0, card.y);
  if (card.x === x && card.y === y && card.w === CARD_WIDTH && card.h === h) return card;
  return { ...card, x, y, w: CARD_WIDTH, h };
}

// The list is a persisted blob read back, so it may hold anything: only strings are kept, each once, in order.
function uniqueStrings(values: unknown): string[] {
  return Array.isArray(values) ? [...new Set(values.filter(value => typeof value === 'string'))] : [];
}

// A row saved before the favourites left the board holds them as the items of its folder cards.
function liftedFavorites(cards: DashboardCard[]): unknown[] {
  return cards.flatMap(card => (isFolderPayload(card.payload) ? card.payload.items : []));
}

function mainFromStored(stored: StoredMainLayout): MainDashboard {
  const stacked = 'cards' in stored ? stored.cards : stackLegacyPages(stored.legacyPages);
  const cards = dropRepeatedIds(stacked);
  return {
    board: packCards(cards.filter(card => !isFolderPayload(card.payload)).map(clampBoardCard)),
    favorites: uniqueStrings(Array.isArray(stored.favorites) ? stored.favorites : liftedFavorites(stacked)),
  };
}

function hasCard(cards: DashboardCard[], cardId: string): boolean {
  return cards.some(card => card.i === cardId);
}

function findCardSize(cards: DashboardCard[], cardId: string): { w: number; h: number } | null {
  const found = cards.find(card => card.i === cardId);
  return found ? { w: found.w, h: found.h } : null;
}

/**
 * The board a brand-new user starts with: a single product card.
 *
 * Takes the product id rather than baking one in: the card key and its payload
 * ARE the product's identity, so they must carry the network's TLD, which this
 * domain cannot reach.
 */
function defaultCards(productId: string): DashboardCard[] {
  return [
    {
      i: productId,
      x: 0,
      y: 0,
      w: CARD_WIDTH,
      h: 4,
      minH: 4,
      maxH: MAX_WIDGET_HEIGHT,
      resizeHandles: [...DEFAULT_RESIZE_HANDLES],
      payload: { kind: 'product:widget', productId },
    },
  ];
}

export const dashboardLayoutService = {
  sizeHintsToVariants,
  sizeHintsToSupport,
  sizeSupportToLayoutRules,
  getVariantFromHeight,
  getFavoritesDisplay,
  placedProductIds,
  packCards,
  placeCard,
  resizeCard,
  removeCard,
  arrangeCards,
  cleanUpCards,
  mainFromStored,
  defaultCards,
  hasCard,
  findCardSize,
};
