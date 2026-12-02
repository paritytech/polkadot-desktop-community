import { verticalCompactor } from 'react-grid-layout/core';

import { GRID_COLS } from '@/shared/components';

import {
  DEFAULT_RESIZE_HANDLES,
  FAVORITES_FOLDER_ID,
  FOLDER_MIN_HEIGHT,
  HEIGHT_HINT_TO_VARIANT,
  HORIZONTAL_HEIGHT_MARKER,
  MAX_VISIBLE_FAVORITES_BY_VARIANT,
  MAX_WIDGET_HEIGHT,
  MAX_WIDGET_WIDTH,
  SIZE_VARIANT_ORDER,
  WIDGET_VARIANT_GRID_SIZE,
} from './constants';
import {
  type DashboardCard,
  type DashboardCardLayoutRules,
  type DashboardCardPayload,
  type FolderCardPayload,
  type StoredMainLayout,
  type WidgetSizeHints,
  type WidgetSizeIconVariant,
} from './types';

type LayoutRect = { i: string; x: number; y: number; w: number; h: number };

// A folder payload is the `folder` kind carrying an `items` array. The opaque
// content branch of the union also permits `kind: 'folder'` structurally, so the
// `items` check is what actually distinguishes a well-formed folder.
function isFolderPayload(payload: DashboardCardPayload): payload is FolderCardPayload {
  return payload.kind === 'folder' && Array.isArray(payload.items);
}

function asFolder(card: DashboardCard): FolderCardPayload | null {
  return isFolderPayload(card.payload) ? card.payload : null;
}

// Folder is the one structural card kind the dashboard domain owns; every other
// card holds an opaque content payload the domain never interprets.
function isFolderCard(card: DashboardCard): card is DashboardCard & { payload: FolderCardPayload } {
  return isFolderPayload(card.payload);
}

function gridRectsOverlap(ax: number, ay: number, aw: number, ah: number, b: LayoutRect): boolean {
  return ax + aw > b.x && b.x + b.w > ax && ay + ah > b.y && b.y + b.h > ay;
}

function findFavoritesFolder(cards: DashboardCard[]): DashboardCard | null {
  return cards.find(card => isFolderCard(card) && card.i === FAVORITES_FOLDER_ID) ?? null;
}

// Base names of the products currently living in the Favorites folder. The
// folder's `items` are the single source of truth for "is this a favorite",
// so reads across the app derive membership from here rather than tracking it
// separately.
function favoriteProductIds(cards: DashboardCard[]): Set<string> {
  const found = findFavoritesFolder(cards);
  const folder = found ? asFolder(found) : null;
  return new Set(folder?.items);
}

// Every product the user placed on the dashboard, folder contents included. A
// product may be both placed and favorited, so the result is deduplicated while
// preserving first-seen order. Only `product:widget` cards name a product — a
// native card's `i` is a surface id, and emitting it would put a non-product
// identifier on the wire. Folder `items` is a bare string list that mixes both,
// so callers still have to intersect the result with the products they know.
function placedProductIds(cards: DashboardCard[]): string[] {
  const ids = new Set<string>();
  for (const item of cards) {
    if (isFolderCard(item)) {
      for (const productId of item.payload.items) ids.add(productId);
      continue;
    }
    if (item.payload.kind !== 'product:widget') continue;
    ids.add(item.i);
  }

  return [...ids];
}

// Maps a widget's declared size hints to the supported size variants, primarily
// driven by `height`. `width` is optional and only gates horizontal. Returns an
// empty array when the hints don't map to ANY valid variant (e.g. pixel values
// like `{ height: [400], width: 360 }`) — callers treat that as invalid and
// reject the widget.
//
//   { height: [1, 2, 4] }                  → ['small', 'medium', 'large'] (width ignored)
//   { height: [0], width: 2 }              → ['horizontal']
//   { height: [0, 1, 2, 4], width: 2 }     → all four sizes
//
// Horizontal requires BOTH a `0` in `height` and `width === 2`; width alone (or
// a `0` without width 2) does not add it.
function sizeHintsToVariants(hints: WidgetSizeHints): WidgetSizeIconVariant[] {
  const variants = new Set<WidgetSizeIconVariant>();

  for (const height of hints.height) {
    const variant = HEIGHT_HINT_TO_VARIANT[height];
    if (variant) variants.add(variant);
  }

  if (hints.height.includes(HORIZONTAL_HEIGHT_MARKER) && hints.width === MAX_WIDGET_WIDTH) {
    variants.add('horizontal');
  }

  return SIZE_VARIANT_ORDER.filter(variant => variants.has(variant));
}

// Returns null when the hints are invalid (no supported variant) — the caller
// falls back to its own default rules.
function sizeHintsToLayoutRules(hints: WidgetSizeHints): DashboardCardLayoutRules | null {
  const switchableSizes = sizeHintsToVariants(hints);
  if (switchableSizes.length === 0) return null;

  // Derive the resize bounds from the footprints of the offered variants, so the
  // min/max envelope can never exclude a size the menu lets the user pick (e.g.
  // offering `horizontal` (h=4) while `maxH` stayed at 2).
  const sizes = switchableSizes.map(variant => WIDGET_VARIANT_GRID_SIZE[variant]);
  const widths = sizes.map(size => size.w);
  const heights = sizes.map(size => size.h);

  return {
    minH: Math.min(...heights),
    maxH: Math.max(...heights),
    minW: Math.min(...widths),
    maxW: Math.max(...widths),
    switchableSizes,
  };
}

function getVariantFromGridSize(w: number, h: number): WidgetSizeIconVariant {
  if (w === 2 && h === 4) return 'horizontal';
  if (h === 8) return 'large';
  if (h === 4) return 'medium';
  if (h === 2) return 'small';
  return 'small';
}

function getMaxVisibleFavorites(w: number, h: number): number {
  return MAX_VISIBLE_FAVORITES_BY_VARIANT[getVariantFromGridSize(w, h)];
}

// How many favourite tiles to render for a folder of `cap` capacity holding
// `itemCount` items, and whether a trailing "View more" tile is needed. When the
// items overflow the capacity, the last slot is given to "View more" (opening the
// Favorites SPA), so only `cap - 1` items are shown.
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
  return packCards([...cards, { ...card, ...firstFreeSpot(cards, card.w, card.h) }]);
}

function resizeCard(cards: DashboardCard[], cardId: string, size: { w: number; h: number }): DashboardCard[] | null {
  const current = cards.find(card => card.i === cardId);
  if (!current) return null;

  const minW = current.minW ?? 1;
  const maxW = Math.min(current.maxW ?? MAX_WIDGET_WIDTH, MAX_WIDGET_WIDTH);
  const w = Math.max(minW, Math.min(size.w, maxW));
  const maxH = Math.min(current.maxH ?? MAX_WIDGET_HEIGHT, MAX_WIDGET_HEIGHT);
  const h = Math.max(1, Math.min(size.h, maxH));

  if (current.w === w && current.h === h) return cards;

  const resized: DashboardCard = {
    ...current,
    x: Math.max(0, Math.min(current.x, GRID_COLS - w)),
    w,
    h,
    minH: h <= 1 ? 1 : Math.min(current.minH ?? h, h),
    maxW: Math.max(current.maxW ?? MAX_WIDGET_WIDTH, w),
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

// The board holds one folder, the favourites: the first folder takes every
// folder's items and the others are dropped.
function mergeFolders(cards: DashboardCard[]): DashboardCard[] {
  const items = [...new Set(cards.flatMap(card => asFolder(card)?.items ?? []))];
  let kept = false;
  return cards.flatMap(card => {
    const folder = asFolder(card);
    if (!folder) return [card];
    if (kept) return [];
    kept = true;
    return [
      {
        ...card,
        i: FAVORITES_FOLDER_ID,
        h: Math.max(card.h, FOLDER_MIN_HEIGHT),
        minH: FOLDER_MIN_HEIGHT,
        maxW: 1,
        payload: { ...folder, items },
      },
    ];
  });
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
  const w = Math.max(card.minW ?? 1, Math.min(card.w, card.maxW ?? MAX_WIDGET_WIDTH, MAX_WIDGET_WIDTH));
  const h = Math.max(card.minH ?? 1, Math.min(card.h, card.maxH ?? MAX_WIDGET_HEIGHT, MAX_WIDGET_HEIGHT));
  const x = Math.max(0, Math.min(card.x, GRID_COLS - w));
  const y = Math.max(0, card.y);
  if (card.x === x && card.y === y && card.w === w && card.h === h) return card;
  return { ...card, x, y, w, h };
}

function boardFromStored(stored: StoredMainLayout): DashboardCard[] {
  const cards = 'cards' in stored ? stored.cards : stackLegacyPages(stored.legacyPages);
  return packCards(mergeFolders(dropRepeatedIds(cards)).map(clampBoardCard));
}

function hasCard(cards: DashboardCard[], cardId: string): boolean {
  return cards.some(card => card.i === cardId);
}

function findCardSize(cards: DashboardCard[], cardId: string): { w: number; h: number } | null {
  const found = cards.find(card => card.i === cardId);
  return found ? { w: found.w, h: found.h } : null;
}

// A product sits on the board as its own card. The favourites folder does not
// count: a favourite can still be added as a card.
function findProductCardSize(cards: DashboardCard[], productId: string): { w: number; h: number } | null {
  const found = cards.find(card => card.i === productId && !isFolderCard(card));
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
      x: 1,
      y: 0,
      w: 2,
      h: 4,
      minW: 1,
      maxW: MAX_WIDGET_WIDTH,
      minH: 4,
      maxH: MAX_WIDGET_HEIGHT,
      resizeHandles: [...DEFAULT_RESIZE_HANDLES],
      payload: { kind: 'product:widget', productId },
    },
  ];
}

export const dashboardLayoutService = {
  sizeHintsToVariants,
  sizeHintsToLayoutRules,
  getVariantFromGridSize,
  getMaxVisibleFavorites,
  getFavoritesDisplay,
  asFolder,
  isFolderCard,
  placedProductIds,
  findFavoritesFolder,
  favoriteProductIds,
  packCards,
  placeCard,
  resizeCard,
  removeCard,
  arrangeCards,
  cleanUpCards,
  boardFromStored,
  defaultCards,
  hasCard,
  findCardSize,
  findProductCardSize,
};
