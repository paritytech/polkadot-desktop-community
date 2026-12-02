import { AppIcon } from '@/shared/components';
import { isLocalhostUrl, useDisplayedProduct } from '@/domains/product';
import { useProductHeaderProps } from '@/widgets/ProductHeader';

export const PermissionAppsStack = ({ productIds }: { productIds: string[] }) => (
  <span aria-hidden className="flex">
    {productIds.map(productId => (
      <span key={productId} className="-ms-1.5 flex rounded-md ring-2 ring-bg-surface-container first:ms-0">
        <PermissionAppIcon productId={productId} />
      </span>
    ))}
  </span>
);

// localhost identifiers are never on chain, so their resolution is skipped.
const PermissionAppIcon = ({ productId }: { productId: string }) => {
  const { data: product } = useDisplayedProduct(isLocalhostUrl(productId) ? null : productId);
  const { iconSrc, name } = useProductHeaderProps({ product, fallbackName: productId });

  return <AppIcon size="24" src={iconSrc} alt={name} />;
};
