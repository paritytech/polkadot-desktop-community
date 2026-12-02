// @vitest-environment happy-dom

import { RouterProvider, createMemoryHistory, createRootRoute, createRoute, createRouter } from '@tanstack/react-router';
import { render, screen, within } from '@testing-library/react';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { TranslationProvider } from '@/shared/translation';
import { type AggregatedPermission, permissionsUseCase } from '@/domains/product';

import { PermissionListPage } from './PermissionListPage';

// The aggregated-permission read is core-backed, not resource-backed, so the use-case
// method behind the hook is spied in place; the hook itself stays real.
const mocks: { aggregated: AggregatedPermission[] } = { aggregated: [] };

vi.spyOn(permissionsUseCase, 'watchAggregatedPermissions').mockImplementation(() => of(mocks.aggregated));

beforeEach(() => {
  mocks.aggregated = [{ id: 'Microphone', grantedCount: 1, apps: [{ productId: 'tickets.dot', status: 'granted' }] }];
});

// The page navigates through `useNavigate`, so it renders inside a real router over an in-memory history.
const renderPage = async () => {
  const rootRoute = createRootRoute();
  const pageRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: '/',
    component: () => (
      <TranslationProvider>
        <PermissionListPage />
      </TranslationProvider>
    ),
  });
  const router = createRouter({
    routeTree: rootRoute.addChildren([pageRoute]),
    history: createMemoryHistory({ initialEntries: ['/'] }),
  });
  // A RouterProvider renders nothing until the router has matched its first location.
  await router.load();
  render(<RouterProvider router={router} />);
};

describe('PermissionListPage', () => {
  it('counts the apps that answered each permission', async () => {
    await renderPage();

    const row = await screen.findByRole('button', { name: /Microphone/ });

    expect(row).toHaveTextContent('1 app');
    expect(row).toHaveTextContent('Used for features like voice calls, messaging and audio recording');
  });

  it('says no apps for a permission nobody answered', async () => {
    await renderPage();

    const row = await screen.findByRole('button', { name: /Bluetooth/ });

    expect(row).toHaveTextContent('No apps');
  });

  it('shows at most three app icons', async () => {
    const productIds = ['a.dot', 'b.dot', 'c.dot', 'd.dot'];
    mocks.aggregated = [
      {
        id: 'Microphone',
        grantedCount: 4,
        apps: productIds.map(productId => ({ productId, status: 'granted' })),
      },
    ];

    await renderPage();

    const row = await screen.findByRole('button', { name: /Microphone/ });

    expect(within(row).getByText('4 apps')).toBeTruthy();
    expect(row.querySelectorAll('[data-slot="app-icon"]')).toHaveLength(3);
  });

  // happy-dom applies no CSS, so the case checks the wiring.
  it('spans the list well with each permission row', async () => {
    await renderPage();

    const row = await screen.findByRole('button', { name: /Microphone/ });

    expect(row).not.toHaveClass('rounded-xl');
  });

  // happy-dom applies no CSS, so the case checks the wiring.
  it('shows the answering apps side by side, with no ring', async () => {
    mocks.aggregated = [
      {
        id: 'Microphone',
        grantedCount: 2,
        apps: [
          { productId: 'a.dot', status: 'granted' },
          { productId: 'b.dot', status: 'granted' },
        ],
      },
    ];

    await renderPage();

    const row = await screen.findByRole('button', { name: /Microphone/ });
    const icons = row.querySelectorAll('[data-slot="app-icon"]');
    const stack = icons[0]?.closest('[aria-hidden]');

    expect(icons).toHaveLength(2);
    expect(stack).toHaveClass('gap-1');
    for (const icon of icons) {
      for (let el = icon.parentElement; el && el !== stack; el = el.parentElement) {
        expect(el.className).not.toMatch(/(^|\s)(ring-|-ms-)/);
        expect(el).not.toHaveClass('rounded-md');
      }
    }
  });
});
