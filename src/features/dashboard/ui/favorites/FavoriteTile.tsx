import { type ReactNode } from 'react';

import { AppIcon } from '@/shared/components';

type Props = {
  // Resolved icon image URL (e.g. a product's loaded icon).
  iconUrl?: string;
  // Pre-rendered icon node (e.g. a native addable entry's own `icon`), used as-is.
  iconNode?: ReactNode;
  name: string;
};

// Presentational icon+label tile shared by the favourite content providers, so
// resolvable items look identical regardless of which provider supplies them.
export const FavoriteTile = ({ iconUrl, iconNode, name }: Props) => {
  return (
    <span className="flex w-24 flex-col items-center gap-2">
      <AppIcon size="44" src={iconUrl} alt={name}>
        {iconNode ? <span className="flex size-7 items-center justify-center overflow-hidden rounded-sm">{iconNode}</span> : null}
      </AppIcon>
      <span className="max-w-full truncate text-xs text-chrome-text">{name}</span>
    </span>
  );
};
