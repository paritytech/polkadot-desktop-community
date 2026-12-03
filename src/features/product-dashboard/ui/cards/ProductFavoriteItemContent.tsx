import { useDisplayedProduct, useDotNsLabels, useProductIcon } from '@/domains/product';
import { FavoriteTile } from '@/features/dashboard';

type Props = {
  itemId: string;
};

// The product provider for the dashboard's `favoriteItemContentTransformer`.
// Resolves the tile content for a product — committed row OR resolved from
// chain — so a favourite added from the browse catalog (not yet installed)
// still renders its icon+name instead of a blank tile. Renders nothing when
// `itemId` is not a resolvable product, so the transformer falls through to
// other providers.
export const ProductFavoriteItemContent = ({ itemId }: Props) => {
  const { data: product } = useDisplayedProduct(itemId);
  const { data: iconUrl } = useProductIcon(product?.icon ?? null);
  const labels = useDotNsLabels();

  if (!product) return null;

  // Prefer the manifest display name; fall back to the dotNS address.
  const name = product.displayName || labels.shortLabel(product.baseName);

  return <FavoriteTile iconUrl={iconUrl ?? undefined} name={name} />;
};
