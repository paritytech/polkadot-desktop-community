// @vitest-environment happy-dom

import 'fake-indexeddb/auto';

import { act, fireEvent, render, screen } from '@testing-library/react';
import { BehaviorSubject, of, throwError } from 'rxjs';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { TEST_IDS } from '@/shared/test-ids';
import { TranslationProvider } from '@/shared/translation';
import { type DashboardCard, type MainDashboard, cardsUseCase, mainDashboardResource } from '@/domains/application';

import { Dashboard } from './Dashboard';

const widgetCard: DashboardCard = { i: 'widget-1', x: 0, y: 0, w: 1, h: 4, payload: { kind: 'widget' } };

const renderDashboard = () =>
  render(
    <TranslationProvider>
      <Dashboard />
    </TranslationProvider>,
  );

describe('Dashboard', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('shows the empty state and logs the error when the board read fails', async () => {
    const readError = new Error('read failed');
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    mainDashboardResource.instead(() => throwError(() => readError));

    renderDashboard();

    expect(await screen.findByTestId(TEST_IDS.dashboardEmptyState)).toBeInTheDocument();
    expect(consoleError).toHaveBeenCalledWith(expect.any(String), readError);
  });

  it('renders the board as one grid', async () => {
    mainDashboardResource.instead(() => of({ board: [widgetCard], favorites: [] }));

    renderDashboard();

    expect(await screen.findAllByTestId(TEST_IDS.dashboardGrid)).toHaveLength(1);
  });

  it('scrolls the favourites together with the widgets', async () => {
    mainDashboardResource.instead(() => of({ board: [widgetCard], favorites: ['a'] }));

    renderDashboard();

    const row = await screen.findByTestId(TEST_IDS.dashboardFavoritesRow);
    expect(screen.getByTestId(TEST_IDS.dashboardGrid)).toContainElement(row);
  });

  it('keeps the open Add Widget search when the empty board gets its first card', async () => {
    const board = new BehaviorSubject<MainDashboard>({ board: [], favorites: [] });
    mainDashboardResource.instead(() => board);

    renderDashboard();

    fireEvent.click(await screen.findByTestId(TEST_IDS.dashboardAddWidgetButton));
    fireEvent.change(await screen.findByTestId(TEST_IDS.addWidgetSearchInput), { target: { value: 'weather' } });
    act(() => board.next({ board: [widgetCard], favorites: [] }));

    await screen.findByTestId(TEST_IDS.dashboardGrid);
    expect(screen.getByTestId(TEST_IDS.addWidgetSearchInput)).toHaveValue('weather');
  });

  it('cleans up the board from the context menu', async () => {
    const cleanUpCards = vi.spyOn(cardsUseCase, 'cleanUpCards').mockResolvedValue(true);
    mainDashboardResource.instead(() => of({ board: [widgetCard], favorites: [] }));

    renderDashboard();

    fireEvent.contextMenu(await screen.findByTestId(TEST_IDS.dashboardGrid));
    const cleanUpItem = await screen.findByText('Cleanup Dashboard');
    // The use case resolves after the click; the async act lets its settle re-render inside act.
    await act(async () => {
      fireEvent.click(cleanUpItem);
    });

    expect(cleanUpCards).toHaveBeenCalledTimes(1);
  });
});
