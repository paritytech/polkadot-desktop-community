// @vitest-environment happy-dom

import { RouterProvider, createMemoryHistory, createRootRoute, createRoute, createRouter } from '@tanstack/react-router';
import { render, screen } from '@testing-library/react';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';

import { TranslationProvider } from '@/shared/translation';
import { permissionsUseCase } from '@/domains/product';

import { PermissionListPage } from './PermissionListPage';

// The aggregated-permission read is core-backed, not resource-backed, so the use-case
// method behind the hook is spied in place; the hook itself stays real.
vi.spyOn(permissionsUseCase, 'watchAggregatedPermissions').mockImplementation(() =>
  of([{ id: 'Microphone', grantedCount: 1, apps: [{ productId: 'tickets.dot', status: 'granted' }] }]),
);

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
});
