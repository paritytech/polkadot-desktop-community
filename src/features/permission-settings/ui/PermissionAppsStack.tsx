import { AppIcon } from '@/shared/components';
import { useDisplayedProduct } from '@/domains/product';
import { useProductHeaderProps } from '@/widgets/ProductHeader';

export const PermissionAppsStack = ({ productIds }: { productIds: string[] }) => (
  <span aria-hidden className="flex gap-1">
    {productIds.map(productId => (
      <span key={productId} className="flex">
        <PermissionAppIcon productId={productId} />
      </span>
    ))}
  </span>
);

const PermissionAppIcon = ({ productId }: { productId: string }) => {
  const { data: product } = useDisplayedProduct(productId);
  const { iconSrc, name } = useProductHeaderProps({ product, fallbackName: productId });

  return <AppIcon size="24" src={iconSrc} alt={name} />;
};
