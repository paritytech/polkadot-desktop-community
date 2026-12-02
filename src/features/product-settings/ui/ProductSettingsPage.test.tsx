// @vitest-environment happy-dom

import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';

import { TranslationProvider } from '@/shared/translation';
import {
  type PersistedProduct,
  type ProductPermissionEntry,
  PERMISSION_IDS,
  permissionsUseCase,
  productsResource,
} from '@/domains/product';
import { productManagementUseCase } from '@/aggregates/product-management';

import { ProductSettingsPage } from './ProductSettingsPage';

// The permission reads are core-backed (an injected adapter, not a resource), so the
// use-case methods behind the hooks are spied in place.
const watchProductPermissions = vi.spyOn(permissionsUseCase, 'watchProductPermissions').mockReturnValue(of([]));
vi.spyOn(permissionsUseCase, 'watchGrantedPatterns').mockReturnValue(of([]));
vi.spyOn(permissionsUseCase, 'watchGrantedAccountAccess').mockReturnValue(of([]));
vi.spyOn(productManagementUseCase, 'clearProductData').mockResolvedValue();
const forgetProductMock = vi.spyOn(productManagementUseCase, 'forgetProduct').mockResolvedValue(true);

function seedProducts(records: Partial<PersistedProduct>[]) {
  productsResource.instead(() => of(records as PersistedProduct[]));
}

const page = (productId: string, onBack: VoidFunction = vi.fn()) => (
  <TranslationProvider>
    <ProductSettingsPage productId={productId} onBack={onBack} />
  </TranslationProvider>
);

const renderPage = (productId: string, onBack?: VoidFunction) => render(page(productId, onBack));

describe('ProductSettingsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    watchProductPermissions.mockReturnValue(of([]));
  });

  it('forgets a permission-only product even when it cannot be resolved', async () => {
    const user = userEvent.setup();
    renderPage('localhost:5173');

    await user.click(await screen.findByRole('button', { name: 'Forget App' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Forget App' }));

    expect(forgetProductMock).toHaveBeenCalledWith('localhost:5173');
  });

  it('renders the product description', async () => {
    seedProducts([{ baseName: 'editor.dot', displayName: 'Editor', description: 'Lightweight editor' }]);
    renderPage('editor.dot');

    expect(await screen.findByText('Lightweight editor')).toBeInTheDocument();
  });

  it('returns to the Apps list', async () => {
    const user = userEvent.setup();
    const onBack = vi.fn();
    renderPage('localhost:5173', onBack);

    await user.click(await screen.findByRole('button', { name: 'Apps' }));

    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('shows the cache and forget rows under Data on this device', async () => {
    renderPage('localhost:5173');

    expect(await screen.findByText('Data on this device')).toBeInTheDocument();
    expect(screen.getByText('Cache')).toBeInTheDocument();
    expect(screen.getByText('Clears all site data and resets permissions')).toBeInTheDocument();
  });

  it('starts afresh when the page moves to another app', async () => {
    const microphoneGranted: ProductPermissionEntry[] = PERMISSION_IDS.map(permissionId => ({
      permissionId,
      status: permissionId === 'Microphone' ? 'granted' : 'ask',
    }));
    watchProductPermissions.mockImplementation(({ productId }) => of(productId === 'a.dot' ? microphoneGranted : []));
    const consoleError = vi.spyOn(console, 'error');
    onTestFinished(() => consoleError.mockRestore());

    const user = userEvent.setup();
    const { rerender } = renderPage('a.dot');
    await screen.findByRole('group', { name: 'Microphone access' });
    await user.click(screen.getByRole('button', { name: 'Forget App' }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();

    rerender(page('b.dot'));

    await waitFor(() => expect(screen.queryByRole('group', { name: 'Microphone access' })).not.toBeInTheDocument());
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.getAllByText('Requested permissions')).toHaveLength(1);
    expect(consoleError.mock.calls.flat().join(' ')).not.toContain('same key');
  });
});
