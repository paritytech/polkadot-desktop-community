import * as PopoverPrimitive from '@radix-ui/react-popover';
import { type ComponentProps, type PropsWithChildren } from 'react';

import { cnTw } from '@/shared/utils';
import { FloatingSurface } from '../FloatingSurface/FloatingSurface';
import { BodyLockSweep } from '../_helpers/BodyLockSweep';

type PopoverContentProps = Omit<ComponentProps<typeof PopoverPrimitive.Content>, 'className' | 'asChild'>;

const PopoverContent = ({ sideOffset = 8, style, children, ...props }: PopoverContentProps) => {
  return (
    <PopoverPrimitive.Portal>
      <PopoverPrimitive.Content
        asChild
        sideOffset={sideOffset}
        style={{ transformOrigin: 'var(--radix-popover-content-transform-origin)', ...style }}
        {...props}
      >
        <FloatingSurface inset="none">
          <BodyLockSweep />
          {children}
        </FloatingSurface>
      </PopoverPrimitive.Content>
    </PopoverPrimitive.Portal>
  );
};

type PopoverPanelProps = PropsWithChildren<{ 'data-testid'?: string; width?: 'md' | 'lg' }>;

const PopoverPanel = ({ 'data-testid': testId, width = 'md', children }: PopoverPanelProps) => {
  return (
    // The radius matches the popover surface's (FloatingSurface, rounded-surface) so the sticky header's backdrop blur stays inside its rounded corners.
    <div
      data-testid={testId}
      className={cnTw('flex h-136 flex-col overflow-hidden rounded-surface', width === 'md' && 'w-89', width === 'lg' && 'w-96')}
    >
      {children}
    </div>
  );
};

const PopoverPanelScroll = ({ children }: PropsWithChildren) => {
  return <div className="flex min-h-0 flex-1 scroll-below-header-12 flex-col overflow-y-auto">{children}</div>;
};

/** dot.li's glass popover over Radix: the content floats on the shared surface, 8 from its trigger by default. */
export const Popover = {
  Root: PopoverPrimitive.Root,
  Trigger: PopoverPrimitive.Trigger,
  Anchor: PopoverPrimitive.Anchor,
  Content: PopoverContent,
  /** The fixed frame, 544 px tall and 356 px wide (384 px at `width="lg"`), of a popover that hosts a whole panel, the direct child of `Content`. Its children stack in a column. */
  Panel: PopoverPanel,
  /** A column of a `Panel` that takes the space left and scrolls under its first child, a sticky `SurfaceHeader`. */
  PanelScroll: PopoverPanelScroll,
};
