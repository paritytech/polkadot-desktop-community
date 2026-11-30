// @vitest-environment happy-dom

import { act, fireEvent, render, screen } from '@testing-library/react';
import { type WheelEventHandler } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { MessageScroller } from './MessageScroller';

const renderScroller = (stickyHeader?: 'bar' | 'bar-with-description') =>
  render(
    <MessageScroller.Provider>
      <MessageScroller.Root>
        <MessageScroller.Viewport label="Messages" stickyHeader={stickyHeader}>
          <MessageScroller.Content>
            <MessageScroller.Item messageId="m1">first row</MessageScroller.Item>
          </MessageScroller.Content>
        </MessageScroller.Viewport>
      </MessageScroller.Root>
    </MessageScroller.Provider>,
  );

const followingScroller = (messageIds: string[], onWheel?: WheelEventHandler<HTMLDivElement>) => (
  <MessageScroller.Provider autoScroll>
    <MessageScroller.Root>
      <MessageScroller.Viewport label="Messages" onWheel={onWheel}>
        <MessageScroller.Content>
          {messageIds.map(messageId => (
            <MessageScroller.Item key={messageId} messageId={messageId}>
              {messageId}
            </MessageScroller.Item>
          ))}
        </MessageScroller.Content>
      </MessageScroller.Viewport>
    </MessageScroller.Root>
  </MessageScroller.Provider>
);

const nextFrame = () => act(() => new Promise(resolve => requestAnimationFrame(() => resolve(undefined))));

// happy-dom does no layout. The scroller measures its content from its rows' boxes, so the first row gets a box whose
// bottom sits at the content height, and the viewport a 500 px client height. The view starts at the end of 2000 px
// of content, and after the gesture a third row grows the content to 2060 px.
async function gestureAtEndThenGrow(gesture: (viewport: HTMLElement) => void, onWheel?: WheelEventHandler<HTMLDivElement>) {
  const { rerender } = render(followingScroller(['m1', 'm2'], onWheel));
  const viewport = screen.getByRole('region');
  let contentHeight = 2000;
  Object.defineProperty(viewport, 'clientHeight', { configurable: true, value: 500 });
  Object.defineProperty(viewport, 'scrollHeight', { configurable: true, get: () => contentHeight });
  screen.getByText('m1').getBoundingClientRect = () =>
    DOMRect.fromRect({ x: 0, y: contentHeight - 40 - viewport.scrollTop, width: 100, height: 40 });

  viewport.scrollTop = 1500;
  act(() => {
    viewport.dispatchEvent(new Event('scroll'));
  });
  await nextFrame();

  const scrollTo = vi.fn();
  viewport.scrollTo = scrollTo;
  act(() => gesture(viewport));

  contentHeight = 2060;
  rerender(followingScroller(['m1', 'm2', 'm3'], onWheel));
  await nextFrame();

  return scrollTo;
}

describe('MessageScroller', () => {
  it('renders a labelled region holding a log of rows keyed by message id', () => {
    renderScroller();

    expect(screen.getByRole('region', { name: 'Messages' })).toBeInTheDocument();
    expect(screen.getByRole('log')).toContainElement(screen.getByText('first row'));
    expect(screen.getByText('first row')).toHaveAttribute('data-message-id', 'm1');
  });

  it('offsets the rows below a sticky header', () => {
    const { unmount } = renderScroller('bar');
    expect(screen.getByRole('region')).toHaveClass('scroll-below-header-12');
    unmount();

    renderScroller('bar-with-description');
    expect(screen.getByRole('region')).toHaveClass('scroll-below-header-16');
  });

  it('adds no row offset without a sticky header', () => {
    renderScroller();

    expect(screen.getByRole('region')).not.toHaveClass('scroll-below-header-12');
    expect(screen.getByRole('region')).not.toHaveClass('scroll-below-header-16');
  });

  it('keeps following the bottom after a downward wheel at the end', async () => {
    const onWheel = vi.fn();
    const scrollTo = await gestureAtEndThenGrow(viewport => {
      viewport.dispatchEvent(new WheelEvent('wheel', { bubbles: true, deltaY: 40 }));
    }, onWheel);

    expect(scrollTo).toHaveBeenCalledWith({ top: 1560, behavior: 'auto' });
    expect(onWheel).toHaveBeenCalledTimes(1);
  });

  it('releases following after an upward wheel', async () => {
    const scrollTo = await gestureAtEndThenGrow(viewport => {
      viewport.dispatchEvent(new WheelEvent('wheel', { bubbles: true, deltaY: -40 }));
    });

    expect(scrollTo).not.toHaveBeenCalled();
  });

  it('keeps following the bottom after End at the end', async () => {
    const scrollTo = await gestureAtEndThenGrow(viewport => {
      fireEvent.keyDown(viewport, { key: 'End' });
    });

    expect(scrollTo).toHaveBeenCalledWith({ top: 1560, behavior: 'auto' });
  });

  it('releases following after Shift+Space', async () => {
    const scrollTo = await gestureAtEndThenGrow(viewport => {
      fireEvent.keyDown(viewport, { key: ' ', shiftKey: true });
    });

    expect(scrollTo).not.toHaveBeenCalled();
  });
});
