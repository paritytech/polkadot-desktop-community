// @vitest-environment happy-dom

import { RouterProvider, createMemoryHistory, createRootRoute, createRoute, createRouter } from '@tanstack/react-router';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { NEVER, of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { TranslationProvider } from '@/shared/translation';
import { formatBytes } from '@/shared/utils';
import { type Product, chainResolveResource, executableCacheResource, permissionsUseCase } from '@/domains/product';
// eslint-disable-next-line boundaries/dependencies -- the read behind the hook; the barrel exposes the hook but not the use case
import { interactionUseCase } from '@/domains/product/$usecase/interaction';

import { ProductListSettingsPage } from './ProductListSettingsPage';

// A permission-only row comes from the core's permission slots — an adapter, not a
// resource — so the use-case read behind the hook is spied in place.
const watchInteractedProducts = vi.spyOn(interactionUseCase, 'watchInteractedProducts').mockReturnValue(of([]));

// Every row reads what its app is allowed from the core, so these reads are spied in place as well.
const watchProductPermissions = vi.spyOn(permissionsUseCase, 'watchProductPermissions').mockReturnValue(of([]));
const watchGrantedPatterns = vi.spyOn(permissionsUseCase, 'watchGrantedPatterns').mockReturnValue(of([]));
const watchGrantedAccountAccess = vi.spyOn(permissionsUseCase, 'watchGrantedAccountAccess').mockReturnValue(of([]));

// Nothing is committed, so every row falls through to the chain resolution, which
// is the read under test.
const resolveFromChain = vi.fn(({ identifier: _identifier }: { identifier: string }) => null);

const TICKETS: Product = {
  baseName: 'tickets.dot',
  displayName: 'Ticket App',
  description: '',
  icon: { cid: '', format: 'png' },
  executables: {},
};

// The page navigates through `useNavigate`, so it renders inside a real router over an in-memory history.
const renderPage = async () => {
  const rootRoute = createRootRoute();
  const pageRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: '/',
    component: () => (
      <TranslationProvider>
        <ProductListSettingsPage />
      </TranslationProvider>
    ),
  });
  const router = createRouter({
    routeTree: rootRoute.addChildren([pageRoute]),
    history: createMemoryHistory({ initialEntries: ['/'] }),
  });
  // A RouterProvider renders nothing until the router has matched its first location.
  await router.load();

  return render(<RouterProvider router={router} />);
};

describe('ProductListSettingsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    watchInteractedProducts.mockReturnValue(of([]));
    watchProductPermissions.mockReturnValue(of([]));
    watchGrantedPatterns.mockReturnValue(of([]));
    watchGrantedAccountAccess.mockReturnValue(of([]));
    resolveFromChain.mockClear();
    chainResolveResource.instead(resolveFromChain);
  });

  it('renders a permission-only row with the raw id as fallback label', async () => {
    watchInteractedProducts.mockReturnValue(of([{ kind: 'permissionOnly', productId: 'browsed.dot' }]));

    await renderPage();

    await waitFor(() => expect(resolveFromChain).toHaveBeenCalledWith(expect.objectContaining({ identifier: 'browsed.dot' })));
    expect(screen.getAllByText('browsed.dot').length).toBeGreaterThan(0);
  });

  it("shows a permission-only row's address once", async () => {
    watchInteractedProducts.mockReturnValue(of([{ kind: 'permissionOnly', productId: 'browsed.dot' }]));

    await renderPage();

    expect((await screen.findAllByText('browsed.dot')).length).toBe(1);
  });

  it('does not chain-resolve localhost permission-only entries', async () => {
    watchInteractedProducts.mockReturnValue(of([{ kind: 'permissionOnly', productId: 'localhost:5173' }]));

    await renderPage();

    expect((await screen.findAllByText('localhost:5173')).length).toBeGreaterThan(0);
    expect(resolveFromChain).not.toHaveBeenCalled();
  });

  it('shows loading rows until the list settles', async () => {
    watchInteractedProducts.mockReturnValue(NEVER);

    const { container } = await renderPage();

    const busy = container.querySelector<HTMLElement>('[aria-busy="true"]');
    expect(busy).not.toBeNull();
    expect(within(busy ?? container).queryByRole('button')).toBeNull();
  });

  it('stops showing loading rows when the list read fails', async () => {
    watchInteractedProducts.mockReturnValue(throwError(() => new Error('read failed')));

    const { container } = await renderPage();

    await waitFor(() => expect(container.querySelector('[aria-busy="true"]')).toBeNull());
  });

  it('says when a search matches nothing and clears it', async () => {
    watchInteractedProducts.mockReturnValue(of([{ kind: 'committed', product: TICKETS }]));

    const { container } = await renderPage();

    expect(await screen.findByText('Ticket App')).toBeTruthy();
    expect(container.querySelector('[aria-busy="true"]')).toBeNull();

    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'wallet' } });

    expect(await screen.findByText('No apps match “wallet”')).toBeTruthy();
    expect(screen.queryByText('Ticket App')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Clear search' }));

    expect(screen.getByRole<HTMLInputElement>('searchbox').value).toBe('');
    expect(await screen.findByText('Ticket App')).toBeTruthy();
  });

  // happy-dom applies no CSS, so the case checks the wiring.
  it('spans the list well with each app row', async () => {
    watchInteractedProducts.mockReturnValue(of([{ kind: 'committed', product: TICKETS }]));

    await renderPage();

    const row = (await screen.findByText('Ticket App')).closest('button');

    expect(row).not.toHaveClass('rounded-xl');
  });

  it('shows the allowed permissions and the cache size on the row', async () => {
    watchInteractedProducts.mockReturnValue(of([{ kind: 'committed', product: TICKETS }]));
    watchProductPermissions.mockReturnValue(
      of([
        { permissionId: 'Clipboard', status: 'granted' },
        { permissionId: 'Microphone', status: 'granted' },
        { permissionId: 'Camera', status: 'granted' },
        { permissionId: 'Notifications', status: 'granted' },
        { permissionId: 'Location', status: 'granted' },
      ]),
    );
    watchGrantedPatterns.mockReturnValue(of([{ pattern: 'api.tickets.example', status: 'granted' }]));
    watchGrantedAccountAccess.mockReturnValue(of([{ targetProductId: 'wallet.dot', status: 'granted' }]));
    executableCacheResource.instead(() =>
      of([
        {
          baseName: 'tickets.dot',
          kind: 'app',
          domain: 'tickets.dot',
          contenthash: '0x00',
          status: 'ready',
          sizeBytes: 12_400_000,
          updatedAt: 1000,
        },
      ]),
    );

    await renderPage();

    expect(
      await screen.findByRole('img', {
        name: 'Allowed: Clipboard, Microphone, Camera, Notifications, Location, Web Domains, Alias',
      }),
    ).toBeTruthy();
    expect(screen.getByText('+3')).toBeTruthy();
    expect(await screen.findByText(formatBytes(12_400_000))).toBeTruthy();
  });
});
