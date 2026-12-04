import { type MouseEvent, type PropsWithChildren, type ReactNode } from 'react';

import { cnTw } from '@/shared/utils';

type ChatBubbleRootProps = PropsWithChildren<{
  direction: 'outgoing' | 'incoming';
  tail?: boolean;
  testId?: string;
  onContextMenu?: (event: MouseEvent<HTMLDivElement>) => void;
}>;

const ChatBubbleRoot = ({ direction, tail = false, testId, onContextMenu, children }: ChatBubbleRootProps) => (
  <div
    data-direction={direction}
    data-testid={testId}
    className={cnTw(
      'group/chat-bubble flex max-w-130 flex-col rounded-2xl',
      direction === 'outgoing'
        ? cnTw('bg-chrome-surface-inverted text-chrome-on-inverted', tail && 'rounded-ee-sm')
        : cnTw('bg-chrome-surface-nested text-chrome-text', tail && 'rounded-es-sm'),
    )}
    onContextMenu={onContextMenu}
  >
    {children}
  </div>
);

type ChatBubbleBodyProps = PropsWithChildren<{ meta: ReactNode }>;

const ChatBubbleBody = ({ meta, children }: ChatBubbleBodyProps) => (
  <div className="flex w-full items-end justify-between gap-1.5 px-3 py-2">
    <p className="min-w-0 flex-1 text-base wrap-anywhere whitespace-pre-line">{children}</p>
    {meta}
  </div>
);

type ChatBubbleMetaProps = PropsWithChildren;

// `pb-0.5` lifts the time to the baseline of the last text line, which the row aligns to its bottom edge.
const ChatBubbleMeta = ({ children }: ChatBubbleMetaProps) => (
  <div className="flex shrink-0 items-center gap-0.5 pb-0.5 text-xs font-medium whitespace-nowrap text-chrome-subtle group-data-[direction=outgoing]/chat-bubble:text-chrome-on-inverted-muted">
    {children}
  </div>
);

/**
 * A chat message bubble: an outgoing or incoming frame, coloured by its direction. Compose `Root` with the parts `Body`
 * and `Meta`.
 */
export const ChatBubble = {
  /**
   * The bubble's frame: its colours, its rounding and, with `tail`, the squared corner on its own side. It has no
   * padding: each child frames itself, so a `Body` pads its text while a quote or an attachment MAY run to the frame.
   */
  Root: ChatBubbleRoot,
  /**
   * The text row: the message text, then one `Meta` passed as `meta`, aligned to the bottom of the last line.
   */
  Body: ChatBubbleBody,
  /**
   * An optional "edited" control, then the time, then an optional `size-3` status mark. Each takes the part's colour
   * through `currentColor`.
   */
  Meta: ChatBubbleMeta,
};
