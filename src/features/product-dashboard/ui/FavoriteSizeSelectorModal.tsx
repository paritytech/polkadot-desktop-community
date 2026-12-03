import { useNavigate } from '@tanstack/react-router';
import { useCallback, useMemo } from 'react';

import { dashboardLayoutService, useDashboardCards, useFavoriteProductIds } from '@/domains/application';
import { catalogService, useCatalogListings } from '@/domains/product';
import { type Product, usePersistedProducts } from '@/domains/product';
import { AddToDashboardDialogShell, useAddDashboardContent } from '@/features/dashboard';

import { AddWidgetModalProductPanel } from './add-widget/AddWidgetModalProductPanel';

type FavoriteSizeSelectorModalProps = {
  product: Product;
  isOpen: boolean;
  onClose: VoidFunction;
};

export const FavoriteSizeSelectorModal = ({ product, isOpen, onClose }: FavoriteSizeSelectorModalProps) => {
  const navigate = useNavigate();
  const { data: products = [] } = usePersistedProducts();
  const { data: cards } = useDashboardCards();
  const { data: favoriteProductIds } = useFavoriteProductIds();
  const { data: publishedListings } = useCatalogListings('widget', isOpen);
  const { addContent } = useAddDashboardContent();

  const handleSelectProduct = useCallback(
    (selected: Product, size: { w: number; h: number }) =>
      addContent({
        kind: 'product:widget',
        product: selected,
        size,
      }),
    [addContent],
  );

  const dashboardWidgetSize = useMemo(
    () => dashboardLayoutService.findCardSize(cards, product.baseName),
    [cards, product.baseName],
  );

  const displayProduct = useMemo((): Product => {
    const stored = products.find(p => p.baseName === product.baseName) ?? product;
    const listing = catalogService.findListingByBaseName(publishedListings, product.baseName);

    return catalogService.enrichProductWithListing(stored, listing);
  }, [product, products, publishedListings]);

  const handleViewDashboard = useCallback(() => {
    onClose();
    navigate({ to: '/dashboard' });
  }, [navigate, onClose]);

  return (
    <AddToDashboardDialogShell isOpen={isOpen} onClose={onClose}>
      <AddWidgetModalProductPanel
        selectedProduct={displayProduct}
        isProductPending={false}
        favoriteProductIds={favoriteProductIds}
        dashboardWidgetSize={dashboardWidgetSize}
        onSelectProduct={handleSelectProduct}
        onViewDashboard={handleViewDashboard}
      />
    </AddToDashboardDialogShell>
  );
};
