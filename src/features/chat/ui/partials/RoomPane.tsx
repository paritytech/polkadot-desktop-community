import { type FC, type PropsWithChildren } from 'react';

export const RoomPane: FC<PropsWithChildren> = ({ children }) => (
  <div className="chrome-rim flex min-w-0 flex-1 flex-col overflow-hidden rounded-surface bg-chrome-surface">{children}</div>
);
