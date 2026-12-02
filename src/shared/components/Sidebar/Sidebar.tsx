import { Link } from '@tanstack/react-router';
import { type PropsWithChildren, type ReactNode } from 'react';

import { cnTw } from '@/shared/utils';
import { SectionLabel } from '../SectionLabel/SectionLabel';

type SidebarLinkProps = PropsWithChildren<{
  to: string;
  icon: ReactNode;
}>;

const SidebarItem = ({ icon, to, children }: SidebarLinkProps) => {
  return (
    <Link to={to} className="block appearance-none rounded-md">
      {({ isActive }) => (
        <div
          className={cnTw(
            'flex h-control items-center rounded-md px-3 transition-colors',
            isActive ? 'bg-chrome-surface-nested text-fg-primary' : 'text-fg-primary hover:bg-chrome-surface-nested',
          )}
        >
          <span className="flex min-w-0 flex-1 pressable-content items-center gap-2 pressable-row">
            <span className="flex size-4 shrink-0 items-center justify-center">{icon}</span>
            <span className="text-sm">{children}</span>
          </span>
        </div>
      )}
    </Link>
  );
};

type SidebarGroupProps = PropsWithChildren<{
  title: ReactNode;
}>;

const SidebarGroup = ({ title, children }: SidebarGroupProps) => {
  return (
    <section>
      <div className="p-2">
        <SectionLabel>{title}</SectionLabel>
      </div>
      <div className="flex flex-col">{children}</div>
    </section>
  );
};

export const Sidebar = {
  Item: SidebarItem,
  Group: SidebarGroup,
};
