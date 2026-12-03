import { useTransformer } from '@/shared/di';
import { favoriteItemContentTransformer } from '../../di';

type Props = {
  itemId: string;
};

// One favourite's tile content, resolved through the content seam.
// `useTransformer` runs once per tile instance (one hook per component, not a
// loop), so provider handlers can return hook-bound nodes. Renders nothing when
// no provider claims the id.
export const FavoriteItemContent = ({ itemId }: Props) => {
  const content = useTransformer(favoriteItemContentTransformer, { itemId });

  return content ?? null;
};
