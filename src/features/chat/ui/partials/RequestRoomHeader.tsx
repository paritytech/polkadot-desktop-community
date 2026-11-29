import { type ReactNode } from 'react';

import { Avatar, DropdownMenu, IconButton, SurfaceHeader } from '@/shared/components';
import { EllipsisIcon } from '@/shared/icons';
import { useTranslation } from '@/shared/translation';

type RequestRoomHeaderProps = {
  /** Already-formatted display name (see `formatPeerName`). */
  name: string;
  /** Sticks the header over the room's scroller; the header MUST be the scroller's first child. */
  sticky?: boolean;
} & (
  | {
      /** Single destructive action in the overflow menu (decline / cancel / leave). */
      actionIcon: ReactNode;
      actionLabel: string;
      onAction: VoidFunction;
    }
  | { actionIcon?: never; actionLabel?: never; onAction?: never }
);

/**
 * Shared chat-header for the request rooms (incoming request, draft invitation,
 * outgoing pending): avatar + name and, when the room
 * supplies one, an overflow menu with a single destructive action.
 */
export const RequestRoomHeader = ({ name, sticky, actionIcon, actionLabel, onAction }: RequestRoomHeaderProps) => {
  const { t } = useTranslation();

  return (
    <SurfaceHeader.Root inset="bar" sticky={sticky}>
      <SurfaceHeader.Icon>
        <Avatar label={name} size="24" />
      </SurfaceHeader.Icon>
      <SurfaceHeader.Title>{name}</SurfaceHeader.Title>
      {onAction ? (
        <SurfaceHeader.Trailing>
          <DropdownMenu.Root>
            <DropdownMenu.Trigger asChild>
              <IconButton label={t('feature.chat.roomActions')}>
                <EllipsisIcon />
              </IconButton>
            </DropdownMenu.Trigger>
            <DropdownMenu.Content align="end">
              <DropdownMenu.Item variant="danger" onClick={onAction}>
                {actionIcon}
                {actionLabel}
              </DropdownMenu.Item>
            </DropdownMenu.Content>
          </DropdownMenu.Root>
        </SurfaceHeader.Trailing>
      ) : null}
    </SurfaceHeader.Root>
  );
};
