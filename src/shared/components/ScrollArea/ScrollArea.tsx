import { type PropsWithChildren } from 'react';

import { cnTw } from '@/shared/utils';

type Props = PropsWithChildren<{
  /**
   * The content starts with a sticky `SurfaceHeader` bar: the content below it takes a scroll margin of its height, so
   * focused content stays clear of it while the bar's own controls take focus without scrolling. `bar` is a title
   * alone (48 px), `bar-with-description` a title with a description (64 px).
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
