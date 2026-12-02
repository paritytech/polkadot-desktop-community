// @vitest-environment happy-dom

import { RouterProvider, createMemoryHistory, createRootRoute, createRoute, createRouter } from '@tanstack/react-router';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { BehaviorSubject, of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { TEST_IDS } from '@/shared/test-ids';
import { TranslationProvider } from '@/shared/translation';
import { type AggregatedPermission, type PersistedProduct, permissionsUseCase, productsResource } from '@/domains/product';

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

const MICROPHONE_HELD: AggregatedPermission[] = [
  { id: 'Microphone', grantedCount: 1, apps: [{ productId: 'tickets.dot', status: 'granted' }] },
];

let aggregated$: BehaviorSubject<AggregatedPermission[]>;

// The aggregated-permission read and the write are core-backed, not resource-backed, so the use-case
// methods behind the hooks are spied in place; the hooks themselves stay real.
beforeEach(() => {
  aggregated$ = new BehaviorSubject<AggregatedPermission[]>([]);
  vi.spyOn(permissionsUseCase, 'watchAggregatedPermissions').mockImplementation(() => aggregated$);
  vi.spyOn(permissionsUseCase, 'setPermissionStatus').mockResolvedValue();
});

afterEach(() => {
  vi.restoreAllMocks();
});

// The page navigates through `useNavigate`, so it renders inside a real router over an in-memory history.
const renderPage = async (permissionId: string, onBack: VoidFunction = () => {}) => {
  const rootRoute = createRootRoute();
  const pageRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: '/',
    component: () => (
      <TranslationProvider>
        <PermissionDetailPage permissionId={permissionId} onBack={onBack} />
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

const findTicketsControl = () => screen.findByRole('group', { name: 'Microphone access for Ticket App' });

const isPressed = (control: HTMLElement, name: string) =>
  within(control).getByRole('button', { name }).getAttribute('aria-pressed') === 'true';

describe('PermissionDetailPage', () => {
  it('lists each app that answered, with its answer pressed', async () => {
    seedTicketsProduct();
    aggregated$.next(MICROPHONE_HELD);

    await renderPage('Microphone');

    const control = await findTicketsControl();

    expect(isPressed(control, 'Allow')).toBe(true);
    expect(screen.getByText('1 app')).toBeTruthy();
  });

  it('spans the list well with each app row', async () => {
    seedTicketsProduct();
    aggregated$.next(MICROPHONE_HELD);

    await renderPage('Microphone');

    const row = await screen.findByTestId(TEST_IDS.permissionRow);

    // happy-dom applies no CSS, so the case checks the wiring.
    expect(row).not.toHaveClass('rounded-xl');
  });

  it('writes the picked answer to the core', async () => {
    seedTicketsProduct();
    aggregated$.next(MICROPHONE_HELD);

    await renderPage('Microphone');

    fireEvent.click(within(await findTicketsControl()).getByRole('button', { name: 'Deny' }));

    await waitFor(() =>
      expect(permissionsUseCase.setPermissionStatus).toHaveBeenCalledWith(
        expect.objectContaining({
          productId: 'tickets.dot',
          request: { tag: 'Device', value: 'Microphone' },
          status: 'denied',
        }),
      ),
    );
  });

  it('keeps a reset app on the page with Ask pressed', async () => {
    seedTicketsProduct();
    aggregated$.next(MICROPHONE_HELD);

    await renderPage('Microphone');
    await findTicketsControl();

    act(() => aggregated$.next([]));

    const control = await findTicketsControl();

    await waitFor(() => expect(isPressed(control, 'Ask')).toBe(true));
  });

  it('keeps the reported answer after a rejected write', async () => {
    seedTicketsProduct();
    aggregated$.next(MICROPHONE_HELD);
    vi.spyOn(permissionsUseCase, 'setPermissionStatus').mockRejectedValue(new Error('core gone'));

    await renderPage('Microphone');

    const control = await findTicketsControl();
    fireEvent.click(within(control).getByRole('button', { name: 'Deny' }));

    await waitFor(() => expect(permissionsUseCase.setPermissionStatus).toHaveBeenCalledTimes(1));
    await expect(vi.mocked(permissionsUseCase.setPermissionStatus).mock.results[0]?.value).rejects.toThrow('core gone');
    expect(isPressed(control, 'Allow')).toBe(true);
    expect(isPressed(control, 'Deny')).toBe(false);
  });

  it('shows the empty state for a permission no app answered', async () => {
    aggregated$.next([{ id: 'Camera', grantedCount: 1, apps: [{ productId: 'tickets.dot', status: 'granted' }] }]);

    await renderPage('Microphone');

    expect(await screen.findByText('No apps have requested this permission')).toBeTruthy();
  });

  it('returns to the Permissions list', async () => {
    const onBack = vi.fn();

    await renderPage('Microphone', onBack);

    fireEvent.click(await screen.findByRole('button', { name: 'Permissions' }));

    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('titles the rules card with a level 3 heading', async () => {
    await renderPage('Microphone');

    expect(await screen.findByRole('heading', { level: 3, name: 'Rules & Safeguards' })).toBeTruthy();
    for (const rule of [
      'Push-to-talk or explicit recording trigger',
      'No background listening',
      'Visual indicator when active',
      'Access only through host mediation',
    ]) {
      expect(screen.getByText(rule)).toBeTruthy();
    }
  });
});
