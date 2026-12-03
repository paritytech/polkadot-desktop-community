import { describe, expect, it } from 'vitest';

import { FAVORITES_FOLDER_ID, FOLDER_MIN_HEIGHT, MAX_WIDGET_HEIGHT } from './constants';
import { dashboardLayoutService } from './service';
import { type DashboardCard, type StoredMainLayout } from './types';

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

const card = (id: string, rect: { x: number; y: number; w?: number; h?: number }): DashboardCard => ({
  ...widget(id),
  ...rect,
});

const byId = (cards: DashboardCard[], id: string): DashboardCard => {
  const found = cards.find(item => item.i === id);
  if (!found) throw new Error(`no card ${id}`);
  return found;
};

describe('sizeHintsToVariants', () => {
  it('maps height hints to size variants', () => {
    expect(dashboardLayoutService.sizeHintsToVariants({ height: [1, 2, 4] })).toEqual(['small', 'medium', 'large']);
  });

  it('does not read a 0 height', () => {
    expect(dashboardLayoutService.sizeHintsToVariants({ height: [0, 2] })).toEqual(['medium']);
  });

  it('returns empty when no height maps to a size variant', () => {
    expect(dashboardLayoutService.sizeHintsToVariants({ height: [0] })).toEqual([]);
    expect(dashboardLayoutService.sizeHintsToVariants({ height: [400] })).toEqual([]);
    expect(dashboardLayoutService.sizeHintsToVariants({ height: [3] })).toEqual([]);
  });
});

describe('sizeHintsToLayoutRules', () => {
  it('derives the height bounds from the offered sizes', () => {
    expect(dashboardLayoutService.sizeHintsToLayoutRules({ height: [1, 2, 4] })).toEqual({
      minH: 2,
      maxH: 8,
      switchableSizes: ['small', 'medium', 'large'],
    });
  });

  it('returns null for invalid hints', () => {
    expect(dashboardLayoutService.sizeHintsToLayoutRules({ height: [0] })).toBeNull();
    expect(dashboardLayoutService.sizeHintsToLayoutRules({ height: [3] })).toBeNull();
  });
});

describe('getVariantFromHeight', () => {
  it('maps card heights to size variants', () => {
    expect(dashboardLayoutService.getVariantFromHeight(2)).toBe('small');
    expect(dashboardLayoutService.getVariantFromHeight(4)).toBe('medium');
    expect(dashboardLayoutService.getVariantFromHeight(8)).toBe('large');
  });

  it('falls back to small for an unknown height', () => {
    expect(dashboardLayoutService.getVariantFromHeight(3)).toBe('small');
  });
});

describe('getMaxVisibleFavorites', () => {
  it('caps small at 3 (1 row × 3 cols)', () => {
    expect(dashboardLayoutService.getMaxVisibleFavorites(2)).toBe(3);
  });

  it('caps medium at 9 (3 rows × 3 cols)', () => {
    expect(dashboardLayoutService.getMaxVisibleFavorites(4)).toBe(9);
  });

  it('caps large at 15 (5 rows × 3 cols)', () => {
    expect(dashboardLayoutService.getMaxVisibleFavorites(8)).toBe(15);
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

    it('narrows a wider card to one column', () => {
      const next = dashboardLayoutService.placeCard([card('a', { x: 0, y: 0, h: 4 })], card('n', { x: 0, y: 0, w: 2, h: 4 }));

      expect(byId(next, 'n')).toMatchObject({ w: 1, x: 1, y: 0 });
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

    it('does not widen a card over its neighbour', () => {
      const cards = [card('a', { x: 0, y: 0, h: 4 }), card('c', { x: 1, y: 0, h: 4 })];

      const next = dashboardLayoutService.resizeCard(cards, 'a', { w: 2, h: 4 });

      expect(next).toBe(cards);
      expect(byId(next!, 'a').w).toBe(1);
      expect(byId(next!, 'c')).toMatchObject({ x: 1, y: 0 });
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

    it('lowers minH to the new height and keeps one column', () => {
      const next = dashboardLayoutService.resizeCard([{ ...card('a', { x: 0, y: 0, h: 8 }), minH: 8 }], 'a', {
        w: 1,
        h: 4,
      });

      expect(byId(next!, 'a')).toMatchObject({ h: 4, minH: 4, w: 1 });

      const narrowed = dashboardLayoutService.resizeCard([card('b', { x: 3, y: 0, h: 4 })], 'b', { w: 2, h: 2 });

      expect(byId(narrowed!, 'b')).toMatchObject({ w: 1, h: 2, x: 3 });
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
    it('returns the same array when no card moves', () => {
      const cards = [card('a', { x: 0, y: 0 }), card('b', { x: 1, y: 0 })];

      expect(dashboardLayoutService.cleanUpCards(cards)).toBe(cards);
    });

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
  describe('boardFromStored', () => {
    it('stacks legacy pages, each below the pages before it', () => {
      const board = dashboardLayoutService.boardFromStored({
        legacyPages: [[card('p1', { x: 0, y: 0, w: 2, h: 4 })], [card('p2', { x: 0, y: 0, w: 2, h: 4 })]],
      });

      expect(byId(board, 'p1').y).toBe(0);
      expect(byId(board, 'p2').y).toBe(4);
    });

    it('reads a card id held by two legacy pages as one card', () => {
      const board = dashboardLayoutService.boardFromStored({
        legacyPages: [[card('a', { x: 0, y: 0, w: 2, h: 4 })], [card('a', { x: 0, y: 0, w: 2, h: 4 })]],
      });

      expect(board).toHaveLength(1);
      expect(byId(board, 'a').y).toBe(0);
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
      expect(folders[0]).toMatchObject({ i: FAVORITES_FOLDER_ID, h: FOLDER_MIN_HEIGHT, minH: FOLDER_MIN_HEIGHT });
      expect(dashboardLayoutService.asFolder(folders[0]!)?.items).toEqual(['x', 'y', 'z']);
    });

    it('narrows a stored card to one column', () => {
      const board = dashboardLayoutService.boardFromStored({ cards: [card('a', { x: 3, y: 0, w: 5 })] });

      expect(byId(board, 'a')).toMatchObject({ w: 1, x: 3 });

      const pair = dashboardLayoutService.boardFromStored({
        cards: [card('h', { x: 2, y: 0, w: 2, h: 4 }), card('b', { x: 3, y: 0, h: 4 })],
      });

      expect(byId(pair, 'h')).toMatchObject({ w: 1, h: 4, x: 2, y: 0 });
      expect(byId(pair, 'b')).toMatchObject({ x: 3, y: 0 });
    });

    it('packs the board', () => {
      const board = dashboardLayoutService.boardFromStored({ cards: [card('a', { x: 0, y: 40 })] });

      expect(byId(board, 'a').y).toBe(0);
    });
  });

  describe('mainFromStored', () => {
    it('lifts the folder items into the favourites', () => {
      const main = dashboardLayoutService.mainFromStored({ cards: [widget('a.dot'), favoritesFolder(['x.dot', 'chat'])] });

      expect(main.favorites).toEqual(['x.dot', 'chat']);
      expect(main.board.map(item => item.i)).toEqual(['a.dot']);
    });

    it('joins the items of every folder in card order without repeats', () => {
      const main = dashboardLayoutService.mainFromStored({
        cards: [userFolder('a', ['x', 'y']), { ...userFolder('b', ['y', 'z']), x: 1 }],
      });

      expect(main.favorites).toEqual(['x', 'y', 'z']);
      expect(main.board).toEqual([]);
    });

    it('keeps only string items', () => {
      const main = dashboardLayoutService.mainFromStored({
        cards: [{ ...widget('f'), payload: { kind: 'folder', items: ['x', 3, null] } }],
      });

      expect(main.favorites).toEqual(['x']);
    });

    it('reads the stored favourites and drops a folder card', () => {
      const main = dashboardLayoutService.mainFromStored({ cards: [favoritesFolder(['old'])], favorites: ['new'] });

      expect(main.favorites).toEqual(['new']);
      expect(main.board).toEqual([]);
    });

    it('lifts folders from legacy pages', () => {
      const main = dashboardLayoutService.mainFromStored({ legacyPages: [[favoritesFolder(['x'])], [widget('a.dot')]] });

      expect(main.favorites).toEqual(['x']);
      expect(main.board.map(item => item.i)).toEqual(['a.dot']);
    });

    it('keeps only unique strings of the stored favourites', () => {
      // The stored row is a persisted blob read back, so its list may hold anything the types do not admit.
      const stored: StoredMainLayout = JSON.parse('{ "cards": [], "favorites": ["a", "a", 3] }');

      expect(dashboardLayoutService.mainFromStored(stored).favorites).toEqual(['a']);
    });

    it('reads a row with no folder and no favourites as an empty list', () => {
      expect(dashboardLayoutService.mainFromStored({ cards: [widget('a.dot')] }).favorites).toEqual([]);
    });

    it('packs and narrows the board', () => {
      const main = dashboardLayoutService.mainFromStored({ cards: [card('a', { x: 3, y: 2, w: 2 })] });

      expect(main.board[0]).toMatchObject({ x: 3, y: 0, w: 1 });
    });
  });

  it('starts a new user with one product card', () => {
    const cards = dashboardLayoutService.defaultCards('browse.dot');

    expect(cards).toHaveLength(1);
    expect(cards[0]).toMatchObject({
      i: 'browse.dot',
      x: 0,
      y: 0,
      w: 1,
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
    const cards = [card('a', { x: 0, y: 0, w: 1, h: 8 })];

    expect(dashboardLayoutService.findCardSize(cards, 'a')).toEqual({ w: 1, h: 8 });
    expect(dashboardLayoutService.findCardSize(cards, 'missing')).toBeNull();
  });
});
