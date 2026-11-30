// @vitest-environment happy-dom

import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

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

describe('MessageScroller', () => {
  it('renders a labelled region holding a log of rows keyed by message id', () => {
    renderScroller();

    expect(screen.getByRole('region', { name: 'Messages' })).toBeInTheDocument();
    expect(screen.getByRole('log')).toContainElement(screen.getByText('first row'));
    expect(screen.getByText('first row')).toHaveAttribute('data-message-id', 'm1');
  });

  it('pads the scroll for a sticky header', () => {
    const { unmount } = renderScroller('bar');
    expect(screen.getByRole('region')).toHaveClass('scroll-pt-12');
    unmount();

    renderScroller('bar-with-description');
    expect(screen.getByRole('region')).toHaveClass('scroll-pt-16');
  });

  it('adds no scroll padding without a sticky header', () => {
    renderScroller();

    expect(screen.getByRole('region')).not.toHaveClass('scroll-pt-12');
    expect(screen.getByRole('region')).not.toHaveClass('scroll-pt-16');
  });
});
