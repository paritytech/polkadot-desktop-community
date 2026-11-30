import { type PropsWithChildren } from 'react';

import { cnTw } from '@/shared/utils';

type Props = PropsWithChildren<{
  /**
   * The content starts with a sticky `SurfaceHeader` bar: the scroll padding of its height keeps focused and
   * scrolled-to content clear of it. `bar` is a title alone (48 px), `bar-with-description` a title with a
   * description (64 px).
   */
  stickyHeader?: 'bar' | 'bar-with-description';
}>;

export const ScrollArea = ({ stickyHeader, children }: Props) => {
  return (
    <div
      className={cnTw(
        'size-full min-h-0 overflow-y-auto overscroll-contain',
        stickyHeader === 'bar' && 'scroll-below-header-12',
        stickyHeader === 'bar-with-description' && 'scroll-below-header-16',
      )}
    >
      {children}
    </div>
  );
};
