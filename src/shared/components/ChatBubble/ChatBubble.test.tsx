// @vitest-environment happy-dom

import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { ChatBubble } from './ChatBubble';

describe('ChatBubble', () => {
  it('puts the test id and the direction on the root', () => {
    render(
      <ChatBubble.Root direction="outgoing" testId="b">
        x
      </ChatBubble.Root>,
    );

    expect(screen.getByTestId('b')).toHaveAttribute('data-direction', 'outgoing');
  });

  // happy-dom applies no CSS, so the tail cases check the wiring: the corner class each direction rounds.
  it('rounds the end corner of an outgoing tail', () => {
    render(
      <ChatBubble.Root direction="outgoing" tail testId="b">
        x
      </ChatBubble.Root>,
    );

    expect(screen.getByTestId('b')).toHaveClass('rounded-ee-sm');
    expect(screen.getByTestId('b')).not.toHaveClass('rounded-es-sm');
  });

  it('rounds the start corner of an incoming tail', () => {
    render(
      <ChatBubble.Root direction="incoming" tail testId="b">
        x
      </ChatBubble.Root>,
    );

    expect(screen.getByTestId('b')).toHaveClass('rounded-es-sm');
    expect(screen.getByTestId('b')).not.toHaveClass('rounded-ee-sm');
  });

  it('draws no tail by default', () => {
    render(
      <ChatBubble.Root direction="incoming" testId="b">
        x
      </ChatBubble.Root>,
    );

    expect(screen.getByTestId('b')).not.toHaveClass('rounded-es-sm');
    expect(screen.getByTestId('b')).not.toHaveClass('rounded-ee-sm');
  });

  it('renders the body text in a paragraph beside its meta', () => {
    render(
      <ChatBubble.Root direction="incoming">
        <ChatBubble.Body meta={<ChatBubble.Meta>2:33</ChatBubble.Meta>}>hello</ChatBubble.Body>
      </ChatBubble.Root>,
    );

    expect(screen.getByText('hello').tagName).toBe('P');
    expect(screen.getByText('hello').parentElement).toContainElement(screen.getByText('2:33'));
  });

  it('forwards the context menu', () => {
    const onContextMenu = vi.fn();
    render(
      <ChatBubble.Root direction="outgoing" testId="b" onContextMenu={onContextMenu}>
        x
      </ChatBubble.Root>,
    );

    fireEvent.contextMenu(screen.getByTestId('b'));

    expect(onContextMenu).toHaveBeenCalledTimes(1);
  });
});
