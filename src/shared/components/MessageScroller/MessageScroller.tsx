import {
  MessageScroller as MessageScrollerPrimitive,
  useMessageScroller,
  useMessageScrollerScrollable,
} from '@shadcn/react/message-scroller';
import { type ComponentProps, type KeyboardEvent, type WheelEvent } from 'react';

import { cnTw } from '@/shared/utils';

export { useMessageScroller, useMessageScrollerScrollable, useMessageScrollerVisibility } from '@shadcn/react/message-scroller';

type RootProps = Omit<ComponentProps<typeof MessageScrollerPrimitive.Root>, 'className'>;

const Root = (props: RootProps) => {
  return <MessageScrollerPrimitive.Root className="relative flex min-h-0 flex-1 flex-col overflow-hidden" {...props} />;
};

type ViewportProps = Omit<ComponentProps<typeof MessageScrollerPrimitive.Viewport>, 'className' | 'aria-label'> & {
  /** The accessible name of the scrolling region. */
  label: string;
  /**
   * The content starts with a sticky `SurfaceHeader` bar: the rows below it take a scroll margin of its height, so a
   * focused row stays clear of it while the bar's own controls take focus without scrolling. `scrollToMessage` takes
   * its offset from the Provider's `scrollMargin` instead. `bar` is a title alone (48 px), `bar-with-description` a
   * title with a description (64 px).
   */
  stickyHeader?: 'bar' | 'bar-with-description';
};

const Viewport = ({ label, stickyHeader, onWheel, onKeyDown, ...props }: ViewportProps) => {
  const { scrollToEnd } = useMessageScroller();
  const { end } = useMessageScrollerScrollable();

  // TODO(message-scroller): remove when @shadcn/react ships shadcn-ui/ui#12782. 0.3.1 releases bottom-follow on any
  // wheel or scroll key, and a downward one at the end fires no scroll event to re-arm it (shadcn-ui/ui#12766).
  const handleWheel = (event: WheelEvent<HTMLDivElement>) => {
    onWheel?.(event);
    if (event.deltaY > 0 && !end) scrollToEnd({ behavior: 'smooth' });
  };
  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(event);
    const pointsDown =
      event.key === 'ArrowDown' || event.key === 'PageDown' || event.key === 'End' || (event.key === ' ' && !event.shiftKey);
    if (pointsDown && !end) scrollToEnd({ behavior: 'smooth' });
  };

  return (
    <MessageScrollerPrimitive.Viewport
      aria-label={label}
      data-no-app-focus
      className={cnTw(
        'flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain data-pending-scroll:invisible',
        'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-chrome-focus',
        stickyHeader === 'bar' && 'scroll-below-header-12',
        stickyHeader === 'bar-with-description' && 'scroll-below-header-16',
      )}
      onWheel={handleWheel}
      onKeyDown={handleKeyDown}
      {...props}
    />
  );
};

const Content = ({ className, ...props }: ComponentProps<typeof MessageScrollerPrimitive.Content>) => {
  return <MessageScrollerPrimitive.Content className={cnTw('flex grow flex-col', className)} {...props} />;
};

const Item = ({ className, ...props }: ComponentProps<typeof MessageScrollerPrimitive.Item>) => {
  return <MessageScrollerPrimitive.Item className={cnTw('min-w-0 shrink-0', className)} {...props} />;
};

/**
 * A message list that follows its bottom as rows arrive, over the headless `@shadcn/react` scroller. Rows MUST be
 * direct children of `Content` for the scroller to notice rows added at either end.
 */
export const MessageScroller = {
  Provider: MessageScrollerPrimitive.Provider,
  Root,
  Viewport,
  Content,
  Item,
};
