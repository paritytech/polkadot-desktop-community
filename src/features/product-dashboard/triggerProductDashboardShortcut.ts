import { toast } from '@/shared/components';
import { favoritesUseCase } from '@/domains/application';
import { productService, resolveProductUseCase } from '@/domains/product';
import { productManagementUseCase } from '@/aggregates/product-management';
import { openAddToDashboardDialog } from '@/features/dashboard';

export type TranslateFn = (id: string, values?: Record<string, string | number>) => string;

// Same behavior as ProductDashboardMenuItem / Add to Dashboard or Add to Favorites.
export async function triggerProductDashboardShortcut(productId: string, t: TranslateFn): Promise<void> {
  const product = await resolveProductUseCase.resolveProduct(productId);
  if (!product) return;

  if (productService.hasWidget(product)) {
    openAddToDashboardDialog(productId);
    return;
  }

  const productName = product.displayName;
  const isFavorite = await favoritesUseCase.isInFavorites(productId);

  if (isFavorite) {
    const removed = await favoritesUseCase.removeFromFavorites(productId);
    if (removed) {
      toast.success({ title: t('feature.dashboard.menu.toast.removedFromFavorites', { productName }) });
    }
    return;
  }

  const result = await productManagementUseCase.addProductToDashboard(product, { w: 1, h: 1 });
  if (result.ok) {
    toast.success({ title: t('feature.dashboard.menu.toast.addedToFavorites', { productName }) });
  }
}
