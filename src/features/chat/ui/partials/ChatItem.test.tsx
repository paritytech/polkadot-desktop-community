// @vitest-environment happy-dom

import { fireEvent, render, screen, within } from '@testing-library/react';
import { type PropsWithChildren } from 'react';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';

import { ContextMenu } from '@/shared/components';
import { TEST_IDS } from '@/shared/test-ids';
import { TranslationProvider } from '@/shared/translation';
import { type ChatSession } from '@/domains/chat';

import { ChatItem } from './ChatItem';

function makeSession(overrides: Partial<ChatSession> = {}): ChatSession {
  return {
    sessionId: 's1',
    roomId: 'room-1',
    name: of('Alice'),
    messages: of([]),
    lastMessage: of(null),
    unreadCount: of(0),
    participants: of([]),
    sendMessage: async () => {},
    markAsRead: async () => {},
    deleteSession: async () => {},
    ...overrides,
  } as unknown as ChatSession;
}

const wrapper = ({ children }: PropsWithChildren) => <TranslationProvider>{children}</TranslationProvider>;

const rightClickRow = () => {
  fireEvent.contextMenu(screen.getByTestId(TEST_IDS.chatRoomItem));
};

describe('ChatItem', () => {
  it('draws no meta for a chat with no message and nothing unread', () => {
    const { container } = render(<ChatItem session={makeSession()} onClick={vi.fn()} />, { wrapper });

    expect(container.querySelector('[data-slot="list-meta"]')).toBeNull();
  });

  it('shows the unread count in the meta', () => {
    const { container } = render(<ChatItem session={makeSession({ unreadCount: of(2) })} onClick={vi.fn()} />, { wrapper });

    const metas = container.querySelectorAll('[data-slot="list-meta"]');
    expect(metas).toHaveLength(1);
    expect(metas[0]).toHaveTextContent('2');
  });

  it('opens no menu without context actions', () => {
    render(<ChatItem session={makeSession()} onClick={vi.fn()} />, { wrapper });
    rightClickRow();

    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('opens the passed actions on right-click', () => {
    const onLeave = vi.fn();
    render(
      <ChatItem
        session={makeSession()}
        contextActions={<ContextMenu.Item onSelect={onLeave}>Leave</ContextMenu.Item>}
        onClick={vi.fn()}
      />,
      { wrapper },
    );
    rightClickRow();

    expect(screen.getByRole('menu', { name: 'Chat actions' })).toBeInTheDocument();

    fireEvent.click(screen.getByText('Leave'));

    expect(onLeave).toHaveBeenCalledTimes(1);
  });

  it("keeps the row's click with context actions", () => {
    const onClick = vi.fn();
    render(
      <ChatItem
        session={makeSession()}
        contextActions={<ContextMenu.Item onSelect={vi.fn()}>Leave</ContextMenu.Item>}
        onClick={onClick}
      />,
      { wrapper },
    );

    fireEvent.click(within(screen.getByTestId(TEST_IDS.chatRoomItem)).getByRole('button'));

    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('opens the passed actions on a fixed-height row', () => {
    render(
      <ChatItem
        session={makeSession()}
        itemHeight={56}
        contextActions={<ContextMenu.Item onSelect={vi.fn()}>Leave</ContextMenu.Item>}
        onClick={vi.fn()}
      />,
      { wrapper },
    );
    rightClickRow();

    expect(screen.getByRole('menu', { name: 'Chat actions' })).toBeInTheDocument();
  });
});
