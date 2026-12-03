// @vitest-environment happy-dom

import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BehaviorSubject, of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { TEST_IDS } from '@/shared/test-ids';
import { TranslationProvider } from '@/shared/translation';
import { type MainDashboard, favoritesUseCase, mainDashboardResource } from '@/domains/application';
import { openFavoriteItemSideEffect, openFavoritesSideEffect } from '../../di';

import { FavoritesRow } from './FavoritesRow';

const originalWidth = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth');

// happy-dom has no layout: the line's measured width is set here, as the browser would report it.
const setLineWidth = (width: number) => {
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => width });
};

const serveFavorites = (favorites: string[]) => {
  mainDashboardResource.instead(() => of({ board: [], favorites }));
};

const renderRow = () =>
  render(
    <TranslationProvider>
      <FavoritesRow />
    </TranslationProvider>,
  );

describe('FavoritesRow', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe = vi.fn();
        unobserve = vi.fn();
        disconnect = vi.fn();
      },
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    if (originalWidth) Object.defineProperty(HTMLElement.prototype, 'clientWidth', originalWidth);
    else Reflect.deleteProperty(HTMLElement.prototype, 'clientWidth');
  });

  it('renders nothing once the favourites are emptied', async () => {
    setLineWidth(1280);
    const main$ = new BehaviorSubject<MainDashboard>({ board: [], favorites: ['a'] });
    mainDashboardResource.instead(() => main$);

    renderRow();

    await screen.findByTestId(TEST_IDS.dashboardFavoriteIcon);
    act(() => main$.next({ board: [], favorites: [] }));
    await waitFor(() => expect(screen.queryByTestId(TEST_IDS.dashboardFavoritesRow)).not.toBeInTheDocument());
  });

  it('renders no tile before the line is measured', async () => {
    serveFavorites(['a', 'b']);

    renderRow();

    await screen.findByTestId(TEST_IDS.dashboardFavoritesRow);
    expect(screen.queryByTestId(TEST_IDS.dashboardFavoriteIcon)).not.toBeInTheDocument();
    expect(screen.queryByTestId(TEST_IDS.dashboardFavoritesViewMore)).not.toBeInTheDocument();
  });

  it('shows every favourite when they fit', async () => {
    setLineWidth(1280);
    serveFavorites(['a', 'b', 'c']);

    renderRow();

    expect(await screen.findAllByTestId(TEST_IDS.dashboardFavoriteIcon)).toHaveLength(3);
    expect(screen.queryByTestId(TEST_IDS.dashboardFavoritesViewMore)).not.toBeInTheDocument();
  });

  it('gives the last slot to View more when the favourites overflow', async () => {
    const user = userEvent.setup();
    const openFavorites = vi.fn();
    const handler = { available: () => true, body: openFavorites };
    openFavoritesSideEffect.registerHandler(handler);
    setLineWidth(352);
    serveFavorites(['a', 'b', 'c', 'd', 'e']);

    try {
      renderRow();

      expect(await screen.findAllByTestId(TEST_IDS.dashboardFavoriteIcon)).toHaveLength(2);
      await user.click(screen.getByTestId(TEST_IDS.dashboardFavoritesViewMore));

      await waitFor(() => expect(openFavorites).toHaveBeenCalledOnce());
    } finally {
      openFavoritesSideEffect.removeHandler(handler);
    }
  });

  it('opens a favourite', async () => {
    const user = userEvent.setup();
    const openItem = vi.fn();
    const handler = { available: () => true, body: openItem };
    openFavoriteItemSideEffect.registerHandler(handler);
    setLineWidth(1280);
    serveFavorites(['a', 'b']);

    try {
      renderRow();

      const [firstTile] = await screen.findAllByTestId(TEST_IDS.dashboardFavoriteIcon);
      if (!firstTile) throw new Error('no favourite tile rendered');
      await user.click(firstTile);

      await waitFor(() => expect(openItem).toHaveBeenCalledWith({ itemId: 'a' }));
    } finally {
      openFavoriteItemSideEffect.removeHandler(handler);
    }
  });

  it('removes a favourite from its menu', async () => {
    const user = userEvent.setup();
    const removeFromFavorites = vi.spyOn(favoritesUseCase, 'removeFromFavorites').mockResolvedValue(true);
    setLineWidth(1280);
    serveFavorites(['a', 'b']);

    renderRow();

    const [firstTrigger] = await screen.findAllByTestId(TEST_IDS.dashboardFavoriteMenuTrigger);
    if (!firstTrigger) throw new Error('no favourite menu trigger rendered');
    await user.click(firstTrigger);
    await screen.findByRole('menu');
    await user.click(screen.getByTestId(TEST_IDS.dashboardFavoriteRemove));

    expect(removeFromFavorites).toHaveBeenCalledWith('a');
  });

  it('removes a favourite from its context menu', async () => {
    const user = userEvent.setup();
    const removeFromFavorites = vi.spyOn(favoritesUseCase, 'removeFromFavorites').mockResolvedValue(true);
    setLineWidth(1280);
    serveFavorites(['a', 'b']);

    renderRow();

    const [, secondTile] = await screen.findAllByTestId(TEST_IDS.dashboardFavoriteIcon);
    if (!secondTile) throw new Error('no second favourite tile rendered');
    await user.pointer({ keys: '[MouseRight]', target: secondTile });
    await screen.findByRole('menu');
    await user.click(screen.getByTestId(TEST_IDS.dashboardFavoriteRemove));

    expect(removeFromFavorites).toHaveBeenCalledWith('b');
  });
});
