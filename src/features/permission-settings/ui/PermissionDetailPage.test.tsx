// @vitest-environment happy-dom

import { RouterProvider, createMemoryHistory, createRootRoute, createRoute, createRouter } from '@tanstack/react-router';
import { render, screen } from '@testing-library/react';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';

import { TranslationProvider } from '@/shared/translation';
import type * as productDomain from '@/domains/product';
import { type PersistedProduct, permissionsUseCase, productsResource } from '@/domains/product';

import { PermissionDetailPage } from './PermissionDetailPage';

function seedTicketsProduct() {
  const row = {
    baseName: 'tickets.dot',
    displayName: 'Ticket App',
    description: '',
    icon: { cid: '', format: 'png' },
    executables: {},
    pinned: false,
    createdAt: 1000,
    updatedAt: 1000,
  } as unknown as PersistedProduct;

  productsResource.instead(() => of([row]));
}

const mocks = { aggregated: [] as productDomain.AggregatedPermission[] };

// The aggregated-permission read is core-backed, not resource-backed, so the use-case
// method behind the hook is spied in place; the hook itself stays real.
vi.spyOn(permissionsUseCase, 'watchAggregatedPermissions').mockImplementation(() => of(mocks.aggregated));

// The page navigates through `useNavigate`, so it renders inside a real router over an in-memory history.
const renderPage = async (permissionId: string) => {
  const rootRoute = createRootRoute();
  const pageRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: '/',
    component: () => (
      <TranslationProvider>
        <PermissionDetailPage permissionId={permissionId} onBack={() => {}} />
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

describe('PermissionDetailPage', () => {
  it('lists each product holding the permission, without inline pattern dropdowns', async () => {
    seedTicketsProduct();
    mocks.aggregated = [
      {
        id: 'ExternalRequest',
        grantedCount: 1,
        apps: [{ productId: 'tickets.dot', status: 'granted' }],
      },
    ];

    await renderPage('ExternalRequest');

    expect(await screen.findByText('tickets.dot')).toBeTruthy();
    expect(screen.queryByText('https://a.com')).toBeNull();
  });

  // A stored decision no longer carries a surface, so there is no per-surface suffix
  // left to render.
  it('shows the base name alone as the product subtitle', async () => {
    seedTicketsProduct();
    mocks.aggregated = [
      {
        id: 'Microphone',
        grantedCount: 0,
        apps: [{ productId: 'tickets.dot', status: 'denied' }],
      },
    ];

    await renderPage('Microphone');

    expect(await screen.findByText('tickets.dot')).toBeTruthy();
    expect(screen.queryByText(/Allowed for/)).toBeNull();
  });

  it('shows the empty line for a permission no product holds', async () => {
    mocks.aggregated = [];

    await renderPage('Microphone');

    expect(await screen.findByText('No apps have requested this permission')).toBeTruthy();
  });

  it('titles the rules card with a level 3 heading', async () => {
    mocks.aggregated = [];

    await renderPage('ExternalRequest');

    expect(await screen.findByRole('heading', { level: 3, name: 'Rules & Safeguards' })).toBeTruthy();
  });
});
