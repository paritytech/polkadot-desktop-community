// @vitest-environment happy-dom

import { render, screen } from '@testing-library/react';
import { of } from 'rxjs';
import { describe, expect, it } from 'vitest';

import { TranslationProvider } from '@/shared/translation';
import { type PersistedProduct, productsResource } from '@/domains/product';

import { ProductFavoriteItemContent } from './ProductFavoriteItemContent';

const renderContent = (itemId: string) =>
  render(
    <TranslationProvider>
      <ProductFavoriteItemContent itemId={itemId} />
    </TranslationProvider>,
  );

const record: PersistedProduct = {
  baseName: 'alpha.dot',
  displayName: 'Alpha',
  description: '',
  icon: { cid: 'abc', format: 'png' },
  executables: {},
  pinned: false,
  createdAt: 1000,
  updatedAt: 1000,
};

// The real `useDisplayedProduct` reads through `productsResource`; the chain read
// serves its default mock (not on chain), so an id with no row stays unresolved.
describe('ProductFavoriteItemContent', () => {
  it('renders a tile labelled with the id while the product is unresolved', async () => {
    productsResource.instead(() => of([]));

    renderContent('alpha.dot');

    expect(await screen.findByText('alpha.dot')).toBeInTheDocument();
  });

  it('labels a resolved product with its display name', async () => {
    productsResource.instead(() => of([record]));

    renderContent('alpha.dot');

    expect(await screen.findByText('Alpha')).toBeInTheDocument();
  });
});
