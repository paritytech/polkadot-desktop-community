import { type ComponentProps } from 'react';

import { cnTw } from '@/shared/utils';

type FloatingSurfaceProps = Omit<ComponentProps<'div'>, 'className'> & {
  inset?: 'none' | 'menu' | 'tip';
};

// A layer renders in a portal, a sibling of #app, so it inherits no drag region, and Chromium hands a press on a drag
// region to the OS before the renderer sees it. `no-drag` subtracts the layer's own rect so presses land on it.
// The fill and the blur sit on a layer behind the content, not on the surface itself: an element with a backdrop
// filter is a backdrop root, so a sticky header's blur inside it would see only the surface's see-through content and
// draw its blurred copy over the still crisp rows scrolled under it.
export const FloatingSurface = ({ inset = 'none', style, ...rest }: FloatingSurfaceProps) => {
  return (
    <div
      {...rest}
      className={cnTw(
        'chrome-rim isolate z-50 animate-float-in text-chrome-text shadow-chrome-pop outline-none before:absolute before:inset-0 before:-z-10 before:rounded-[inherit] before:bg-chrome-surface before:backdrop-blur-2xl before:backdrop-saturate-150 data-[side=top]:[--float-slide:0.5rem] data-[state=closed]:animate-float-out motion-reduce:[animation-duration:0.01ms] motion-reduce:data-[state=closed]:[animation-duration:0.01ms]',
        inset === 'none' && 'rounded-surface',
        inset === 'menu' && 'min-w-48 overflow-y-auto rounded-surface p-1',
        inset === 'tip' && 'rounded-lg px-2.5 py-1.5 text-xs',
      )}
      style={{ ...style, appRegion: 'no-drag' }}
    />
  );
};
