import { useCallback, useMemo } from 'react';

import { dashboardLayoutService } from '@/domains/application';
import { type CatalogListing, type Product, catalogService, useDisplayedProduct } from '@/domains/product';
import { type AddWidgetPanelContext, useAddDashboardContent } from '@/features/dashboard';

import { AddWidgetModalProductPanel } from './AddWidgetModalProductPanel';

export type ProductAddWidgetPanelPayload = { baseName: string; listing: CatalogListing };

// Structural narrow of the contributed entry's opaque payload to the product
// shape, so the transformer handler claims only its own entries without an `as`.
export function isProductAddWidgetPanelPayload(payload: unknown): payload is ProductAddWidgetPanelPayload {
  return (
    typeof payload === 'object' &&
    payload !== null &&
    'baseName' in payload &&
    typeof payload.baseName === 'string' &&
    'listing' in payload
  );
}

type ProductAddWidgetPanelResolverProps = {
  payload: ProductAddWidgetPanelPayload;
  context: AddWidgetPanelContext;
};

// Hook-bound product panel returned by the dashboard's `addWidgetPanelTransformer`
// handler — the transformer body can't call hooks, so it returns this component.
// Resolves the
// chain product for the entry's baseName, enriches it with the catalog listing,
// and dispatches the add through the uniform `addContent` transformer (size 1×1 →
// favourite, else widget).
export const ProductAddWidgetPanelResolver = ({ payload, context }: ProductAddWidgetPanelResolverProps) => {
  const { listing, baseName } = payload;
  const { dashboardCards, favoriteProductIds, onViewDashboard } = context;
  const { addContent } = useAddDashboardContent();

  const previewProduct = useMemo(() => catalogService.productPreviewFromListing(listing), [listing]);
  const { data: resolvedProduct, pending: productPending } = useDisplayedProduct(baseName);
  const product = useMemo(() => {
    const base = resolvedProduct ?? previewProduct;
    return catalogService.enrichProductWithListing(base, listing);
  }, [listing, previewProduct, resolvedProduct]);

  const dashboardWidgetSize = dashboardLayoutService.findCardSize(dashboardCards, product.baseName);

  const handleSelectProduct = useCallback(
    (selected: Product, size: { w: number; h: number }) =>
      addContent({
        kind: 'product:widget',
        product: selected,
        size,
      }),
    [addContent],
  );

  return (
    <AddWidgetModalProductPanel
      selectedProduct={product}
      isProductPending={productPending && !resolvedProduct}
      favoriteProductIds={favoriteProductIds}
      dashboardWidgetSize={dashboardWidgetSize}
      onSelectProduct={handleSelectProduct}
      onViewDashboard={onViewDashboard}
    />
  );
};
