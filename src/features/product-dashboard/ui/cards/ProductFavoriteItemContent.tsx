import { useDisplayedProduct, useDotNsLabels, useProductIcon } from '@/domains/product';
import { FavoriteTile } from '@/features/dashboard';

type Props = {
  itemId: string;
};

// The product provider for the dashboard's `favoriteItemContentTransformer`.
// Resolves the tile content for a product — committed row OR resolved from
// chain — so a favourite added from the browse catalog (not yet installed)
// still renders its icon+name. Always renders a tile: while the product is
// resolving, or if it never resolves, the tile shows the dotNS label of the id
// and the placeholder glyph, so it keeps its place in the row and stays removable.
export const ProductFavoriteItemContent = ({ itemId }: Props) => {
  const { data: product } = useDisplayedProduct(itemId);
  const { data: iconUrl } = useProductIcon(product?.icon ?? null);
  const labels = useDotNsLabels();

  // Prefer the manifest display name; fall back to the dotNS address.
  const name = product?.displayName || labels.shortLabel(product?.baseName ?? itemId);

  return <FavoriteTile iconUrl={iconUrl ?? undefined} name={name} />;
};
