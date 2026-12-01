// @vitest-environment happy-dom

import { render, screen } from '@testing-library/react';
import { type ComponentProps } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { type DashboardCard } from '@/domains/application';
import { dashboardCardContentTransformer } from '../di';
import { type CardRenderProps } from '../types';

import { CardRenderer } from './CardRenderer';

const card: DashboardCard = { i: 'widget-1', x: 0, y: 0, w: 3, h: 2, payload: { kind: 'test:widget' } };

const recordHandler = () => {
  const received: CardRenderProps[] = [];
  dashboardCardContentTransformer.registerHandler({
    available: () => true,
    body: props => {
      received.push(props);
      return <div>card content</div>;
    },
  });
  return received;
};

const lastReceived = (received: CardRenderProps[]) => {
  const props = received.at(-1);
  if (!props) throw new Error('The content handler never ran');
  return props;
};

const makeProps = (overrides: Partial<ComponentProps<typeof CardRenderer>> = {}) => ({
  card,
  menuId: `card:${card.i}`,
  isMenuOpen: false,
  isActivePage: true,
  onMenuOpenChange: vi.fn(),
  onResizeCard: vi.fn(),
  onRemoveCard: vi.fn(),
  onCleanupCards: vi.fn(),
  ...overrides,
});

describe('CardRenderer', () => {
  afterEach(() => {
    dashboardCardContentTransformer.resetHandlers();
  });

  it('skips a render when its props are equal', () => {
    const received = recordHandler();
    const props = makeProps();

    const { rerender } = render(<CardRenderer {...props} />);
    rerender(<CardRenderer {...props} />);

    expect(screen.getByText('card content')).toBeInTheDocument();
    expect(received).toHaveLength(1);
  });

  it('binds resize and remove to its card on the active page', () => {
    const received = recordHandler();
    const props = makeProps();

    render(<CardRenderer {...props} />);
    const rendered = lastReceived(received);
    rendered.onResizeCard({ w: 2, h: 4 });
    rendered.onRemoveCard();

    expect(props.onResizeCard).toHaveBeenCalledWith(card, { w: 2, h: 4 });
    expect(props.onRemoveCard).toHaveBeenCalledWith(card);
  });

  it('reaches its props once its page becomes active', () => {
    const received = recordHandler();
    const props = makeProps({ isActivePage: false });

    const { rerender } = render(<CardRenderer {...props} />);
    rerender(<CardRenderer {...props} isActivePage />);
    const rendered = lastReceived(received);
    rendered.onResizeCard({ w: 2, h: 4 });
    rendered.onRemoveCard();

    expect(props.onResizeCard).toHaveBeenCalledWith(card, { w: 2, h: 4 });
    expect(props.onRemoveCard).toHaveBeenCalledWith(card);
  });

  it('does nothing for a card on another page', () => {
    const received = recordHandler();
    const props = makeProps({ isActivePage: false });

    render(<CardRenderer {...props} />);
    const rendered = lastReceived(received);
    rendered.onResizeCard({ w: 2, h: 4 });
    rendered.onRemoveCard();

    expect(props.onResizeCard).not.toHaveBeenCalled();
    expect(props.onRemoveCard).not.toHaveBeenCalled();
  });

  it("passes the card's size", () => {
    const received = recordHandler();

    render(<CardRenderer {...makeProps()} />);
    const rendered = lastReceived(received);

    expect(rendered.width).toBe(card.w);
    expect(rendered.height).toBe(card.h);
  });
});
