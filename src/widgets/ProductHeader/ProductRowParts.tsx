import { AppIcon, List } from '@/shared/components';

import { type ProductHeaderViewModel } from './hooks';

type Props = ProductHeaderViewModel;

/** The icon, name and address of a product in a `List.Item` row. Render it as the row's first children. */
export const ProductRowParts = ({ name, description, iconSrc }: Props) => (
  <>
    <List.Icon>
      <AppIcon size="40" src={iconSrc} alt={name} />
    </List.Icon>
    <List.Label>{name}</List.Label>
    {description && description !== name ? <List.Description>{description}</List.Description> : null}
  </>
);
