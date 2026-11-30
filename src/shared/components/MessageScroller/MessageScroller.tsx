import { MessageScroller as MessageScrollerPrimitive } from '@shadcn/react/message-scroller';
import { type ComponentProps } from 'react';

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
   * The content starts with a sticky `SurfaceHeader` bar: the scroll padding of its height keeps focused and
   * scrolled-to rows clear of it. `bar` is a title alone (48 px), `bar-with-description` a title with a
   * description (64 px).
   */
  stickyHeader?: 'bar' | 'bar-with-description';
};

const Viewport = ({ label, stickyHeader, ...props }: ViewportProps) => {
  return (
    <MessageScrollerPrimitive.Viewport
      aria-label={label}
      className={cnTw(
        'flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain data-pending-scroll:invisible',
        'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-chrome-focus',
        stickyHeader === 'bar' && 'scroll-pt-12',
        stickyHeader === 'bar-with-description' && 'scroll-pt-16',
      )}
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
