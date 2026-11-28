import { type ReactNode } from 'react';

import { AppIcon, Dialog, SurfaceHeader } from '@/shared/components';
import { type Product } from '@/domains/product';
import { type ProductHeaderViewModel, useProductHeaderProps } from '@/widgets/ProductHeader';

type Props = {
  product?: Nullable<Product>;
  /** The icon tile's fallback when the product has no icon image (native products, add-widget entries). */
  icon?: ReactNode;
} & Partial<ProductHeaderViewModel>;

/** The header of a dialog about one product, whose title is the dialog's title. Render it inside `Dialog.Content`. */
export const ProductDialogHeader = ({ product, icon, name, description, iconSrc }: Props) => {
  const fromProduct = useProductHeaderProps({
    product: product ?? null,
    fallbackName: name ?? '',
    fallbackDomain: description,
  });

  const resolvedName = name ?? fromProduct.name;
  const resolvedDescription = description ?? fromProduct.description;

  return (
    <SurfaceHeader.Root>
      <SurfaceHeader.Icon>
        <AppIcon size="44" src={iconSrc ?? fromProduct.iconSrc} alt={resolvedName}>
          {icon ? (
            <span className="flex size-7 items-center justify-center overflow-hidden [&_svg]:size-full">{icon}</span>
          ) : undefined}
        </AppIcon>
      </SurfaceHeader.Icon>
      <Dialog.Title>{resolvedName}</Dialog.Title>
      {resolvedDescription && resolvedDescription !== resolvedName ? (
        <Dialog.Description>{resolvedDescription}</Dialog.Description>
      ) : null}
    </SurfaceHeader.Root>
  );
};
