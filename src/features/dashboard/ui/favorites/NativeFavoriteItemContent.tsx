import { useTranslation } from '@/shared/translation';
import { useAddableDashboardCards } from '../../hooks/useAddableDashboardCards';

import { FavoriteTile } from './FavoriteTile';

type Props = {
  itemId: string;
};

// TEMPORARY (native stays the dashboard's own concern until natives are
// confirmed): the native provider for `favoriteItemContentTransformer`. Resolves
// the tile content for a native catalog entry (e.g. chat) from the addable-cards
// catalog, reusing the entry's own icon so the favourite matches the Add Widget
// modal. Renders nothing if the entry is missing from the catalog (it was
// unregistered after the handler claimed the id).
export const NativeFavoriteItemContent = ({ itemId }: Props) => {
  const { t } = useTranslation();
  const { byGridId } = useAddableDashboardCards();
  const entry = byGridId.get(itemId);

  if (!entry) return null;

  return <FavoriteTile iconNode={entry.icon} name={t(entry.displayNameKey)} />;
};
