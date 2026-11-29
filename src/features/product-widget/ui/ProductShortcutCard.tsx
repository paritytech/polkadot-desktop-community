import { useNavigate } from '@tanstack/react-router';
import { memo } from 'react';

import { type Icon, useDotNsLabels, usePersistedProductById } from '@/domains/product';
import { ShortcutIcon } from '@/features/dashboard';
import { ProductIcon } from '@/widgets/ProductIcon';

type Props = {
  productId: string;
};

// 1x1 shortcut presentation for a product card. Skips the chrome — clicking
// navigates straight to the full-screen product route.
export const ProductShortcutCard = memo(({ productId }: Props) => {
  const navigate = useNavigate();
  const { data: product } = usePersistedProductById(productId);

  const handleClick = () => {
    navigate({ to: '/product/$id/{-$route}', params: { id: productId } });
  };

  const labels = useDotNsLabels();
  const displayLabel = product ? labels.shortLabel(product.baseName) : productId;
  const icon: Icon = product?.icon ?? { cid: '', format: 'png' };
  const displayName = product?.displayName ?? productId;

  return (
    <ShortcutIcon
      customIcon={<ProductIcon icon={icon} alt={displayName} className="h-8 w-8 rounded-lg object-cover" />}
      label={displayLabel}
      onClick={handleClick}
    />
  );
});
