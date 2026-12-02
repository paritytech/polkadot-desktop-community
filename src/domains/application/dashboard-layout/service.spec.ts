import { describe, expect, it } from 'vitest';

import { FAVORITES_FOLDER_ID, FOLDER_MIN_HEIGHT, MAX_WIDGET_HEIGHT, MAX_WIDGET_WIDTH } from './constants';
import { dashboardLayoutService } from './service';
import { type DashboardCard } from './types';

const widget = (productId: string): DashboardCard => ({
  i: productId,
  x: 0,
  y: 0,
  w: 1,
  h: 4,
  payload: { kind: 'product:widget', productId },
});

const favoritesFolder = (items: string[]): DashboardCard => ({
  i: FAVORITES_FOLDER_ID,
  x: 0,
  y: 0,
  w: 1,
  h: 4,
  payload: { kind: 'folder', items },
});

const nativeCard = (id: string): DashboardCard => ({
  i: id,
  x: 0,
  y: 0,
  w: 1,
  h: 4,
  payload: { kind: `native:${id}` },
});

const userFolder = (folderId: string, items: string[]): DashboardCard => ({
  i: folderId,
  x: 0,
  y: 0,
  w: 1,
  h: 4,
  payload: { kind: 'folder', items },
});

describe('sizeHintsToVariants', () => {
  it('maps heights to vertical variants, ignoring width', () => {
    expect(dashboardLayoutService.sizeHintsToVariants({ height: [1, 2, 4] })).toEqual(['small', 'medium', 'large']);
    expect(dashboardLayoutService.sizeHintsToVariants({ height: [1, 2, 4], width: 2 })).toEqual(['small', 'medium', 'large']);
  });

  it('returns only declared sizes', () => {
    expect(dashboardLayoutService.sizeHintsToVariants({ height: [2] })).toEqual(['medium']);
  });

  it('offers all four sizes only with height [0,1,2,4] and width 2', () => {
    expect(dashboardLayoutService.sizeHintsToVariants({ height: [0, 1, 2, 4], width: 2 })).toEqual([
      'small',
      'medium',
      'large',
      'horizontal',
    ]);
  });

  it('treats height 0 + width 2 as horizontal-only', () => {
    expect(dashboardLayoutService.sizeHintsToVariants({ height: [0], width: 2 })).toEqual(['horizontal']);
  });

  it('does not add horizontal without both a 0 height and width 2', () => {
    // 0 present but width missing/not 2
    expect(dashboardLayoutService.sizeHintsToVariants({ height: [0, 1] })).toEqual(['small']);
    expect(dashboardLayoutService.sizeHintsToVariants({ height: [0, 1], width: 1 })).toEqual(['small']);
    // width 2 but no 0 in height
    expect(dashboardLayoutService.sizeHintsToVariants({ height: [1, 2], width: 2 })).toEqual(['small', 'medium']);
  });

  it('returns empty for invalid (pixel) hints', () => {
    expect(dashboardLayoutService.sizeHintsToVariants({ height: [400], width: 360 })).toEqual([]);
  });

  it('returns empty when no height maps and horizontal does not apply', () => {
    expect(dashboardLayoutService.sizeHintsToVariants({ height: [0] })).toEqual([]);
    expect(dashboardLayoutService.sizeHintsToVariants({ height: [3] })).toEqual([]);
  });
});

describe('sizeHintsToLayoutRules', () => {
  it('derives resize bounds from all four sizes', () => {
    expect(dashboardLayoutService.sizeHintsToLayoutRules({ height: [0, 1, 2, 4], width: 2 })).toEqual({
      minH: 2,
      maxH: 8,
      minW: 1,
      maxW: 2,
      switchableSizes: ['small', 'medium', 'large', 'horizontal'],
    });
  });

  it('keeps width 1 when horizontal is not offered', () => {
    expect(dashboardLayoutService.sizeHintsToLayoutRules({ height: [1, 2, 4] })).toEqual({
      minH: 2,
      maxH: 8,
      minW: 1,
      maxW: 1,
      switchableSizes: ['small', 'medium', 'large'],
    });
  });

  it('locks a horizontal-only widget to a 2x4 footprint', () => {
    expect(dashboardLayoutService.sizeHintsToLayoutRules({ height: [0], width: 2 })).toEqual({
      minH: 4,
      maxH: 4,
      minW: 2,
      maxW: 2,
      switchableSizes: ['horizontal'],
    });
  });

  it('returns null for invalid hints', () => {
    expect(dashboardLayoutService.sizeHintsToLayoutRules({ height: [400], width: 360 })).toBeNull();
    expect(dashboardLayoutService.sizeHintsToLayoutRules({ height: [3] })).toBeNull();
  });
});

describe('getVariantFromGridSize', () => {
  it('maps grid sizes to variants', () => {
    expect(dashboardLayoutService.getVariantFromGridSize(1, 2)).toBe('small');
    expect(dashboardLayoutService.getVariantFromGridSize(1, 4)).toBe('medium');
    expect(dashboardLayoutService.getVariantFromGridSize(1, 8)).toBe('large');
    expect(dashboardLayoutService.getVariantFromGridSize(2, 4)).toBe('horizontal');
  });

  it('falls back to small for unknown sizes', () => {
    expect(dashboardLayoutService.getVariantFromGridSize(3, 3)).toBe('small');
  });
});

describe('getMaxVisibleFavorites', () => {
  it('caps small at 3 (1 row × 3 cols)', () => {
    expect(dashboardLayoutService.getMaxVisibleFavorites(1, 2)).toBe(3);
  });

  it('caps medium at 9 (3 rows × 3 cols)', () => {
    expect(dashboardLayoutService.getMaxVisibleFavorites(1, 4)).toBe(9);
  });

  it('caps large at 15 (5 rows × 3 cols)', () => {
    expect(dashboardLayoutService.getMaxVisibleFavorites(1, 8)).toBe(15);
  });
});

describe('getFavoritesDisplay', () => {
  it('shows all items and no "View more" when within capacity', () => {
    expect(dashboardLayoutService.getFavoritesDisplay(6, 6)).toEqual({ visibleCount: 6, hasViewMore: false });
    expect(dashboardLayoutService.getFavoritesDisplay(3, 6)).toEqual({ visibleCount: 3, hasViewMore: false });
  });

  it('reserves the last slot for "View more" when items overflow capacity', () => {
    // cap 6, 7 items → show 5 + View more.
    expect(dashboardLayoutService.getFavoritesDisplay(7, 6)).toEqual({ visibleCount: 5, hasViewMore: true });
    // cap 12, 13 items → show 11 + View more.
    expect(dashboardLayoutService.getFavoritesDisplay(13, 12)).toEqual({ visibleCount: 11, hasViewMore: true });
  });
});

describe('placedProductIds', () => {
  it('collects widgets and folder items across the board', () => {
    const cards = [widget('wallet'), favoritesFolder(['notes', 'gallery']), widget('governance')];

    expect(dashboardLayoutService.placedProductIds(cards)).toEqual(['wallet', 'notes', 'gallery', 'governance']);
  });

  it('skips a placed card that is not a product', () => {
    // `native:chat` and friends are real placed cards whose `i` is not a product
    // identifier. Emitting one would put a non-product id on the wire.
    expect(dashboardLayoutService.placedProductIds([nativeCard('chat'), widget('wallet')])).toEqual(['wallet']);
  });

  it('still emits a favourited native id, which the caller must filter', () => {
    // A folder's `items` is a bare string list mixing product base names with
    // native grid ids, so this layer cannot tell them apart. `useInputContext`
    // intersects with the installed products; this pins that boundary.
    expect(dashboardLayoutService.placedProductIds([favoritesFolder(['chat', 'wallet'])])).toEqual(['chat', 'wallet']);
  });

  it('deduplicates a product that is both placed and favorited', () => {
    expect(dashboardLayoutService.placedProductIds([widget('wallet'), favoritesFolder(['wallet'])])).toEqual(['wallet']);
  });

  it('returns nothing for an empty dashboard', () => {
    expect(dashboardLayoutService.placedProductIds([])).toEqual([]);
  });
});

describe('favoriteProductIds', () => {
  it('reads the items of the favourites folder', () => {
    const cards = [widget('wallet'), favoritesFolder(['notes', 'gallery'])];

    expect(dashboardLayoutService.favoriteProductIds(cards)).toEqual(new Set(['notes', 'gallery']));
  });

  it('is empty when the board has no favourites folder', () => {
    expect(dashboardLayoutService.favoriteProductIds([widget('wallet')])).toEqual(new Set());
  });

  it('ignores a user folder', () => {
    expect(dashboardLayoutService.favoriteProductIds([userFolder('work', ['notes'])])).toEqual(new Set());
  });
});

describe('findFavoritesFolder', () => {
  it('returns the favourites card', () => {
    const favourites = favoritesFolder(['notes']);

    expect(dashboardLayoutService.findFavoritesFolder([widget('wallet'), favourites])).toBe(favourites);
  });

  it('returns null when the board has none', () => {
    expect(dashboardLayoutService.findFavoritesFolder([widget('wallet'), userFolder('work', [])])).toBeNull();
  });
});

describe('board geometry', () => {
  const card = (id: string, rect: { x: number; y: number; w?: number; h?: number }): DashboardCard => ({
    ...widget(id),
    ...rect,
  });

  const byId = (cards: DashboardCard[], id: string): DashboardCard => {
    const found = cards.find(item => item.i === id);
    if (!found) throw new Error(`no card ${id}`);
    return found;
  };

  describe('packCards', () => {
    it('moves every card up until it touches another', () => {
      const next = dashboardLayoutService.packCards([card('a', { x: 0, y: 4, h: 4 }), card('b', { x: 1, y: 2, h: 2 })]);

      expect(byId(next, 'a').y).toBe(0);
      expect(byId(next, 'b').y).toBe(0);
      expect(next.map(item => item.i)).toEqual(['a', 'b']);
    });

    it('returns the same array for a packed board', () => {
      const cards = [card('a', { x: 0, y: 0 }), card('b', { x: 0, y: 4 })];

      expect(dashboardLayoutService.packCards(cards)).toBe(cards);
    });

    it('keeps the payload', () => {
      const next = dashboardLayoutService.packCards([card('a', { x: 0, y: 4 })]);

      expect(byId(next, 'a').payload).toEqual({ kind: 'product:widget', productId: 'a' });
    });
  });

  it('never mutates its input', () => {
    const cards = [card('a', { x: 0, y: 0, h: 4 }), card('b', { x: 0, y: 4, h: 4 })];
    const before = structuredClone(cards);

    dashboardLayoutService.resizeCard(cards, 'a', { w: 1, h: 8 });

    expect(cards).toEqual(before);
  });

  describe('placeCard', () => {
    it('takes the first free spot in reading order', () => {
      const cards = [card('a', { x: 0, y: 0, h: 8 }), card('b', { x: 1, y: 0, h: 4 })];

      const next = dashboardLayoutService.placeCard(cards, card('c', { x: 0, y: 0, h: 4 }));

      expect(byId(next, 'c')).toMatchObject({ x: 2, y: 0 });
    });

    it('starts a new row below a full one', () => {
      const cards = [0, 1, 2, 3].map(x => card(`c${x}`, { x, y: 0, h: 4 }));

      const next = dashboardLayoutService.placeCard(cards, card('new', { x: 0, y: 0, h: 4 }));

      expect(byId(next, 'new')).toMatchObject({ x: 0, y: 4 });
    });

    it('has no row limit', () => {
      const cards = Array.from({ length: 20 }, (_, index) =>
        card(`c${index}`, { x: index % 4, y: Math.floor(index / 4) * 4, h: 4 }),
      );

      const next = dashboardLayoutService.placeCard(cards, card('new', { x: 0, y: 0, h: 4 }));

      expect(next).toHaveLength(21);
      expect(byId(next, 'new')).toMatchObject({ x: 0, y: 20 });
    });
  });

  describe('resizeCard', () => {
    it('pushes the card below down when a card grows', () => {
      const next = dashboardLayoutService.resizeCard([card('a', { x: 0, y: 0, h: 4 }), card('b', { x: 0, y: 4, h: 4 })], 'a', {
        w: 1,
        h: 8,
      });

      expect(byId(next!, 'a').h).toBe(8);
      expect(byId(next!, 'b').y).toBe(8);
    });

    it('pulls the card below up when a card shrinks', () => {
      const next = dashboardLayoutService.resizeCard([card('a', { x: 0, y: 0, h: 8 }), card('b', { x: 0, y: 8, h: 4 })], 'a', {
        w: 1,
        h: 4,
      });

      expect(byId(next!, 'b').y).toBe(4);
    });

    it('pushes a neighbour down when a card widens over it', () => {
      const next = dashboardLayoutService.resizeCard([card('a', { x: 0, y: 0, h: 4 }), card('c', { x: 1, y: 0, h: 4 })], 'a', {
        w: 2,
        h: 4,
      });

      expect(byId(next!, 'a').w).toBe(2);
      expect(byId(next!, 'c').y).toBe(4);
    });

    it('keeps a widened card inside the grid', () => {
      const next = dashboardLayoutService.resizeCard([card('a', { x: 3, y: 0, w: 1, h: 4 })], 'a', { w: 2, h: 4 });

      expect(byId(next!, 'a').x).toBe(2);
    });

    it('clamps the height to the widget maximum', () => {
      const next = dashboardLayoutService.resizeCard([card('a', { x: 0, y: 0, h: 4 })], 'a', {
        w: 1,
        h: MAX_WIDGET_HEIGHT + 4,
      });

      expect(byId(next!, 'a').h).toBe(MAX_WIDGET_HEIGHT);
    });

    it('returns the same array when the size does not change', () => {
      const cards = [card('a', { x: 0, y: 0, h: 4 })];

      expect(dashboardLayoutService.resizeCard(cards, 'a', { w: 1, h: 4 })).toBe(cards);
    });

    it('returns null for an unknown card', () => {
      expect(dashboardLayoutService.resizeCard([card('a', { x: 0, y: 0 })], 'missing', { w: 1, h: 4 })).toBeNull();
    });

    it('lowers minH to the new height and widens maxW to the new width', () => {
      const next = dashboardLayoutService.resizeCard([{ ...card('a', { x: 0, y: 0, h: 8 }), minH: 8, maxW: 1 }], 'a', {
        w: 1,
        h: 4,
      });

      expect(byId(next!, 'a')).toMatchObject({ h: 4, minH: 4, maxW: 1 });

      const widened = dashboardLayoutService.resizeCard([card('b', { x: 0, y: 0, h: 4 })], 'b', { w: 2, h: 2 });

      expect(byId(widened!, 'b')).toMatchObject({ w: 2, h: 2, minH: 2, maxW: MAX_WIDGET_WIDTH });
    });

    it('does not store the card as fixed', () => {
      const next = dashboardLayoutService.resizeCard([card('a', { x: 0, y: 0, h: 4 }), card('b', { x: 0, y: 4, h: 4 })], 'a', {
        w: 1,
        h: 8,
      });

      expect(next!.some(item => 'static' in item)).toBe(false);
    });
  });

  describe('removeCard', () => {
    it('removes the card and packs the board', () => {
      const next = dashboardLayoutService.removeCard([card('a', { x: 0, y: 0, h: 4 }), card('b', { x: 0, y: 4, h: 4 })], 'a');

      expect(next!.map(item => item.i)).toEqual(['b']);
      expect(byId(next!, 'b').y).toBe(0);
    });

    it('returns null for an unknown card', () => {
      expect(dashboardLayoutService.removeCard([card('a', { x: 0, y: 0 })], 'missing')).toBeNull();
    });
  });

  describe('arrangeCards', () => {
    it('applies the positions and packs the board', () => {
      const cards = [{ ...card('a', { x: 0, y: 0, h: 4 }), minH: 4 }, card('b', { x: 1, y: 0, h: 4 })];

      const next = dashboardLayoutService.arrangeCards(cards, [
        { i: 'a', x: 2, y: 4 },
        { i: 'b', x: 1, y: 0 },
      ]);

      expect(byId(next, 'a')).toMatchObject({ x: 2, y: 0, minH: 4 });
      expect(byId(next, 'a').payload).toEqual({ kind: 'product:widget', productId: 'a' });
    });

    it('returns the same array when the positions match the board', () => {
      const cards = [card('a', { x: 0, y: 0 }), card('b', { x: 1, y: 0 })];

      const next = dashboardLayoutService.arrangeCards(cards, [
        { i: 'a', x: 0, y: 0 },
        { i: 'b', x: 1, y: 0 },
      ]);

      expect(next).toBe(cards);
    });
  });

  describe('cleanUpCards', () => {
    it('fills the gaps in reading order', () => {
      const next = dashboardLayoutService.cleanUpCards([
        card('a', { x: 0, y: 0, h: 8 }),
        card('b', { x: 1, y: 0, h: 8 }),
        card('c', { x: 2, y: 0, h: 2 }),
        card('d', { x: 2, y: 2, h: 2 }),
      ]);

      expect(byId(next, 'd')).toMatchObject({ x: 3, y: 0 });
    });
  });
});

describe('board from a stored layout', () => {
  const card = (id: string, rect: { x: number; y: number; w?: number; h?: number }): DashboardCard => ({
    ...widget(id),
    ...rect,
  });

  const byId = (cards: DashboardCard[], id: string): DashboardCard => {
    const found = cards.find(item => item.i === id);
    if (!found) throw new Error(`no card ${id}`);
    return found;
  };

  describe('boardFromStored', () => {
    it('stacks legacy pages, each below the pages before it', () => {
      const board = dashboardLayoutService.boardFromStored({
        legacyPages: [[card('p1', { x: 0, y: 0, w: 2, h: 4 })], [card('p2', { x: 0, y: 0, w: 2, h: 4 })]],
      });

      expect(byId(board, 'p1').y).toBe(0);
      expect(byId(board, 'p2').y).toBe(4);
    });

    it('gives an empty legacy page no height', () => {
      const board = dashboardLayoutService.boardFromStored({ legacyPages: [[], [card('p2', { x: 0, y: 0, w: 2, h: 4 })]] });

      expect(byId(board, 'p2').y).toBe(0);
    });

    it('measures a legacy page by its tallest card', () => {
      const board = dashboardLayoutService.boardFromStored({
        legacyPages: [
          [card('x', { x: 0, y: 0, w: 1, h: 2 }), card('y', { x: 1, y: 0, w: 1, h: 8 })],
          [card('z', { x: 1, y: 0, w: 1, h: 4 })],
        ],
      });

      expect(byId(board, 'z').y).toBe(8);
    });

    it('merges every folder into the favourites folder', () => {
      const board = dashboardLayoutService.boardFromStored({
        cards: [
          { ...userFolder('a', ['x', 'y']), h: 1 },
          { ...userFolder('b', ['y', 'z']), x: 1 },
        ],
      });

      const folders = board.filter(item => dashboardLayoutService.isFolderCard(item));
      expect(folders).toHaveLength(1);
      expect(folders[0]).toMatchObject({ i: FAVORITES_FOLDER_ID, h: FOLDER_MIN_HEIGHT, minH: FOLDER_MIN_HEIGHT, maxW: 1 });
      expect(dashboardLayoutService.asFolder(folders[0]!)?.items).toEqual(['x', 'y', 'z']);
    });

    it('clamps a card into the grid', () => {
      const board = dashboardLayoutService.boardFromStored({ cards: [card('a', { x: 3, y: 0, w: 5 })] });

      expect(byId(board, 'a')).toMatchObject({ w: MAX_WIDGET_WIDTH, x: 2 });
    });

    it('packs the board', () => {
      const board = dashboardLayoutService.boardFromStored({ cards: [card('a', { x: 0, y: 40 })] });

      expect(byId(board, 'a').y).toBe(0);
    });
  });

  it('starts a new user with one product card', () => {
    const cards = dashboardLayoutService.defaultCards('browse.dot');

    expect(cards).toHaveLength(1);
    expect(cards[0]).toMatchObject({
      i: 'browse.dot',
      x: 1,
      y: 0,
      w: 2,
      h: 4,
      payload: { kind: 'product:widget', productId: 'browse.dot' },
    });
  });

  it('hasCard finds a card by id regardless of kind', () => {
    const cards = [favoritesFolder(['coinflip']), nativeCard('chat')];

    expect(dashboardLayoutService.hasCard(cards, 'chat')).toBe(true);
    expect(dashboardLayoutService.hasCard(cards, FAVORITES_FOLDER_ID)).toBe(true);
    expect(dashboardLayoutService.hasCard(cards, 'coinflip')).toBe(false);
  });

  it('findCardSize returns the size of a card by id', () => {
    const cards = [card('a', { x: 0, y: 0, w: 2, h: 8 })];

    expect(dashboardLayoutService.findCardSize(cards, 'a')).toEqual({ w: 2, h: 8 });
    expect(dashboardLayoutService.findCardSize(cards, 'missing')).toBeNull();
  });

  describe('findProductCardSize', () => {
    it('prefers the top-level card over a folder holding the product', () => {
      const cards = [{ ...userFolder('folder-1', ['my-app']), h: 8 }, card('my-app', { x: 1, y: 0, w: 2, h: 4 })];

      expect(dashboardLayoutService.findProductCardSize(cards, 'my-app')).toEqual({ w: 2, h: 4 });
    });

    it('returns the size of a user folder holding the product', () => {
      const cards = [{ ...userFolder('folder-1', ['my-app']), h: 8 }];

      expect(dashboardLayoutService.findProductCardSize(cards, 'my-app')).toEqual({ w: 1, h: 8 });
    });

    it('ignores the favourites folder', () => {
      expect(dashboardLayoutService.findProductCardSize([favoritesFolder(['my-app'])], 'my-app')).toBeNull();
    });
  });
});
