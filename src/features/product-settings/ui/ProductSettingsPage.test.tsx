// @vitest-environment happy-dom

import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { TranslationProvider } from '@/shared/translation';
import { type PersistedProduct, permissionsUseCase, productsResource } from '@/domains/product';
import { productManagementUseCase } from '@/aggregates/product-management';

import { ProductSettingsPage } from './ProductSettingsPage';

// The permission reads are core-backed (an injected adapter, not a resource), so the
// use-case methods behind the hooks are spied in place.
vi.spyOn(permissionsUseCase, 'watchProductPermissions').mockReturnValue(of([]));
vi.spyOn(permissionsUseCase, 'watchGrantedPatterns').mockReturnValue(of([]));
vi.spyOn(permissionsUseCase, 'watchGrantedAccountAccess').mockReturnValue(of([]));
vi.spyOn(productManagementUseCase, 'clearProductData').mockResolvedValue();
const forgetProductMock = vi.spyOn(productManagementUseCase, 'forgetProduct').mockResolvedValue(true);

function seedProducts(records: Partial<PersistedProduct>[]) {
  productsResource.instead(() => of(records as PersistedProduct[]));
}

const renderPage = (productId: string, onBack: VoidFunction = vi.fn()) =>
  render(
    <TranslationProvider>
      <ProductSettingsPage productId={productId} onBack={onBack} />
    </TranslationProvider>,
  );

describe('ProductSettingsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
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
});
