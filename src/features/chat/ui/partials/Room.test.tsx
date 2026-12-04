// @vitest-environment happy-dom

import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { type Observable, BehaviorSubject, of } from 'rxjs';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { TEST_IDS } from '@/shared/test-ids';
import { TranslationProvider } from '@/shared/translation';
import { type ChatMessage, type ChatSession, type RoomFooter } from '@/domains/chat';

import { Room } from './Room';

function makeSession(footer?: Observable<RoomFooter>, overrides: Partial<ChatSession> = {}): ChatSession {
  // Tests are exempt from the no-`as` rule; we only need the observable surface.
  return {
    sessionId: 's1',
    roomId: 'room-1',
    name: of('Coinflip'),
    messages: of([]),
    lastMessage: of(null),
    unreadCount: of(0),
    participants: of([]),
    footer,
    sendMessage: async () => {},
    markAsRead: async () => {},
    deleteSession: async () => {},
    ...overrides,
  } as unknown as ChatSession;
}

function renderRoom(session: ChatSession) {
  return render(
    <TranslationProvider>
      <Room session={session} />
    </TranslationProvider>,
  );
}

const incomingText = (messageId: string, text: string, timestamp: number): ChatMessage => ({
  messageId,
  sessionId: 's1',
  peer: { type: 'p2p', accountId: '0xpeer', name: 'Alice' },
  timestamp,
  content: { type: 'text', text },
  status: { direction: 'incoming', state: 'new' },
});

const outgoingText = (messageId: string, text: string, timestamp: number): ChatMessage => ({
  ...incomingText(messageId, text, timestamp),
  status: { direction: 'outgoing', state: 'sent' },
});

// happy-dom does no layout. The scroller measures its content from its rows' boxes, so one row gets a box whose
// bottom sits 2000 px down the content, and the viewport a 500 px client height.
function layOutMessageFlow(row: HTMLElement) {
  const viewport = row.closest<HTMLElement>('[role="region"]');
  if (!viewport) throw new Error('message viewport not found');
  Object.defineProperty(viewport, 'clientHeight', { configurable: true, value: 500 });
  Object.defineProperty(viewport, 'scrollHeight', { configurable: true, value: 2000 });
  row.getBoundingClientRect = () => DOMRect.fromRect({ x: 0, y: 1960 - viewport.scrollTop, width: 100, height: 40 });
  return viewport;
}

// A wheel event is the reader's intent: it releases bottom-follow before the scroll lands.
async function scrollViewportTo(viewport: HTMLElement, top: number) {
  act(() => {
    viewport.dispatchEvent(new WheelEvent('wheel', { bubbles: true }));
    viewport.scrollTop = top;
    viewport.dispatchEvent(new Event('scroll'));
  });
  await act(() => new Promise(resolve => requestAnimationFrame(() => resolve(undefined))));
}

// A scroll event with no wheel before it: the scroller re-measures without the reader's intent to leave the bottom.
async function settleViewport(viewport: HTMLElement) {
  act(() => {
    viewport.dispatchEvent(new Event('scroll'));
  });
  await act(() => new Promise(resolve => requestAnimationFrame(() => resolve(undefined))));
}

const reactionOn = (messageId: string, targetId: string, emoji: string, timestamp: number): ChatMessage => ({
  ...incomingText(messageId, '', timestamp),
  content: { type: 'reacted', messageId: targetId, emoji },
});

const rowOf = async (text: string) => {
  const row = (await screen.findByText(text)).closest<HTMLElement>('[data-message-id]');
  if (!row) throw new Error(`row of "${text}" not found`);
  return row;
};

describe('Room', () => {
  it('titles the header with the room name and offers the room actions menu', async () => {
    renderRoom(makeSession());

    expect(await screen.findByRole('heading', { level: 2, name: 'Coinflip' })).toBeInTheDocument();
    expect(screen.getByTestId(TEST_IDS.chatRoomHeaderMenuTrigger)).toBeInTheDocument();
  });

  it('sticks the room header inside the message flow and lifts it above the search bar while searching', async () => {
    const { container } = renderRoom(makeSession());
    await screen.findByRole('heading', { level: 2 });

    const header = container.querySelector('[data-slot="surface-header"]');
    const scroller = header?.parentElement;
    expect(scroller).toHaveClass('overflow-y-auto');
    expect(scroller).toHaveClass('scroll-below-header-12');
    expect(scroller?.firstElementChild).toBe(header);
    expect(header).toHaveClass('sticky');

    const placeholder = screen.getByTestId(TEST_IDS.chatNoMessagesPlaceholder);
    expect(header?.nextElementSibling).toHaveClass('grow');
    expect(placeholder.parentElement).toBe(header?.nextElementSibling);
    expect(placeholder).toHaveClass('flex-1');
    expect(placeholder).not.toHaveClass('size-full');

    act(() => {
      screen.getByRole('button', { name: 'Search' }).click();
    });

    const searchHeader = container.querySelector('[data-slot="surface-header"]');
    if (!searchHeader) throw new Error('header not found');
    expect(searchHeader.closest('.overflow-y-auto')).toBeNull();
    expect(searchHeader).not.toHaveClass('sticky');
    const field = screen.getByPlaceholderText('Search in chat...');
    expect(searchHeader.compareDocumentPosition(field) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('shows the composer for a session without a footer', async () => {
    renderRoom(makeSession());

    expect(await screen.findByTestId(TEST_IDS.chatMessageInput)).toBeInTheDocument();
  });

  it('renders neither the composer nor a card for a session whose footer is none', async () => {
    renderRoom(makeSession(of({ type: 'none' })));

    await screen.findByTestId(TEST_IDS.chatNoMessagesPlaceholder);
    expect(screen.queryByTestId(TEST_IDS.chatMessageInput)).toBeNull();
    expect(screen.queryByTestId(TEST_IDS.chatRoomFooterCard)).toBeNull();
  });

  it('draws the card instead of the composer for a session whose footer is a card', async () => {
    renderRoom(
      makeSession(of({ type: 'card', productId: 'coinflip.dot', messageType: 'scoreboard', payload: new Uint8Array([1]) })),
    );

    const footerCard = await screen.findByTestId(TEST_IDS.chatRoomFooterCard);
    expect(footerCard).toBeInTheDocument();
    expect(footerCard).toHaveClass('w-full', 'max-w-90.25', 'text-base');
    expect(screen.queryByTestId(TEST_IDS.chatMessageInput)).toBeNull();
  });

  it('reads the chat only while the window is focused', async () => {
    const markAsRead = vi.fn(async () => {});
    const messages = new BehaviorSubject<ChatMessage[]>([incomingText('m-1', 'first', 1_700_000_000_000)]);
    renderRoom(makeSession(undefined, { messages, markAsRead }));

    await waitFor(() => expect(markAsRead).toHaveBeenCalled());

    act(() => {
      window.dispatchEvent(new Event('blur'));
    });
    markAsRead.mockClear();
    act(() => {
      messages.next([...messages.value, incomingText('m-2', 'second', 1_700_000_001_000)]);
    });
    await screen.findByText('second');
    expect(markAsRead).not.toHaveBeenCalled();

    act(() => {
      window.dispatchEvent(new Event('focus'));
    });
    await waitFor(() => expect(markAsRead).toHaveBeenCalledTimes(1));
  });

  it('reads the chat only while it is scrolled to the bottom', async () => {
    const markAsRead = vi.fn(async () => {});
    const messages = new BehaviorSubject<ChatMessage[]>([incomingText('m-1', 'first', 1_700_000_000_000)]);
    renderRoom(makeSession(undefined, { messages, markAsRead }));
    await waitFor(() => expect(markAsRead).toHaveBeenCalled());
    const viewport = layOutMessageFlow(await rowOf('first'));

    await scrollViewportTo(viewport, 0);
    markAsRead.mockClear();
    act(() => {
      messages.next([...messages.value, incomingText('m-2', 'second', 1_700_000_001_000)]);
    });
    await screen.findByText('second');
    expect(markAsRead).not.toHaveBeenCalled();

    await scrollViewportTo(viewport, 1500);
    await waitFor(() => expect(markAsRead).toHaveBeenCalledTimes(1));
  });

  it('counts messages that arrive while scrolled up on the scroll-to-bottom button', async () => {
    const messages = new BehaviorSubject<ChatMessage[]>([incomingText('m-1', 'first', 1_700_000_000_000)]);
    renderRoom(makeSession(undefined, { messages }));
    const viewport = layOutMessageFlow(await rowOf('first'));

    await scrollViewportTo(viewport, 0);
    act(() => {
      messages.next([
        ...messages.value,
        incomingText('m-2', 'second', 1_700_000_001_000),
        incomingText('m-3', 'third', 1_700_000_002_000),
      ]);
    });
    await screen.findByText('third');

    const button = await screen.findByTestId(TEST_IDS.chatScrollToBottomButton);
    await waitFor(() => expect(button.parentElement).toHaveTextContent('2'));

    await scrollViewportTo(viewport, 1500);
    await waitFor(() => expect(screen.queryByTestId(TEST_IDS.chatScrollToBottomButton)).not.toBeInTheDocument());
  });

  it('jumps to the bottom when I send while scrolled up', async () => {
    const messages = new BehaviorSubject<ChatMessage[]>([incomingText('m-1', 'first', 1_700_000_000_000)]);
    renderRoom(makeSession(undefined, { messages }));
    const viewport = layOutMessageFlow(await rowOf('first'));
    await scrollViewportTo(viewport, 0);
    const scrollTo = vi.fn();
    viewport.scrollTo = scrollTo;

    act(() => {
      messages.next([...messages.value, outgoingText('m-2', 'mine', 1_700_000_001_000)]);
    });
    await screen.findByText('mine');

    await waitFor(() => expect(scrollTo).toHaveBeenCalledWith({ top: 1500, behavior: 'smooth' }));
  });

  it('counts a new reaction on my message and scrolls to it from the heart button', async () => {
    const messages = new BehaviorSubject<ChatMessage[]>([
      outgoingText('m-1', 'mine', 1_700_000_000_000),
      incomingText('m-2', 'reply', 1_700_000_000_500),
    ]);
    renderRoom(makeSession(undefined, { messages }));
    const viewport = layOutMessageFlow(await rowOf('mine'));
    const scrollTo = vi.fn();
    viewport.scrollTo = scrollTo;

    act(() => {
      messages.next([...messages.value, reactionOn('r-1', 'm-1', '👍', 1_700_000_001_000)]);
    });

    // happy-dom's IntersectionObserver never reports, so no row counts as on screen and the reaction is unread.
    const heart = await screen.findByTestId(TEST_IDS.chatUnreadReactionsButton);
    expect(heart.parentElement).toHaveTextContent('1');

    fireEvent.click(heart);

    // Centring the 40 px row whose top sits at 1960 in a 500 px viewport: 1960 - (500 - 40) / 2.
    expect(scrollTo).toHaveBeenCalledWith({ top: 1730, behavior: 'smooth' });
    await waitFor(() => expect(screen.queryByTestId(TEST_IDS.chatUnreadReactionsButton)).not.toBeInTheDocument());
  });

  it('scrolls to the end from the heart button when the reaction is on the newest message', async () => {
    const messages = new BehaviorSubject<ChatMessage[]>([outgoingText('m-1', 'mine', 1_700_000_000_000)]);
    renderRoom(makeSession(undefined, { messages }));
    const viewport = layOutMessageFlow(await rowOf('mine'));
    await scrollViewportTo(viewport, 0);
    const scrollTo = vi.fn();
    viewport.scrollTo = scrollTo;

    act(() => {
      messages.next([...messages.value, reactionOn('r-1', 'm-1', '👍', 1_700_000_001_000)]);
    });
    fireEvent.click(await screen.findByTestId(TEST_IDS.chatUnreadReactionsButton));

    expect(scrollTo).toHaveBeenCalledWith({ top: 1500, behavior: 'smooth' });
  });

  it('keeps following the bottom after the heart scrolls to the newest message', async () => {
    const messages = new BehaviorSubject<ChatMessage[]>([outgoingText('m-1', 'mine', 1_700_000_000_000)]);
    renderRoom(makeSession(undefined, { messages }));
    const viewport = layOutMessageFlow(await rowOf('mine'));
    await scrollViewportTo(viewport, 0);
    act(() => {
      messages.next([...messages.value, reactionOn('r-1', 'm-1', '👍', 1_700_000_001_000)]);
    });
    fireEvent.click(await screen.findByTestId(TEST_IDS.chatUnreadReactionsButton));
    viewport.scrollTop = 1500;
    await settleViewport(viewport);
    const scrollTo = vi.fn();
    viewport.scrollTo = scrollTo;
    Object.defineProperty(viewport, 'scrollHeight', { configurable: true, value: 2060 });

    act(() => {
      messages.next([...messages.value, incomingText('m-3', 'later', 1_700_000_002_000)]);
    });
    await screen.findByText('later');

    await waitFor(() => expect(scrollTo).toHaveBeenCalledWith({ top: 1560, behavior: 'auto' }));
  });

  describe('with the viewport measured from row boxes', () => {
    // Without IntersectionObserver the scroller decides what is on screen from the rows' boxes, so a test can move a row
    // into or out of view. The viewport box spans 500 px from the top.
    const measureFromBoxes = (viewport: HTMLElement) => {
      viewport.getBoundingClientRect = () => DOMRect.fromRect({ x: 0, y: 0, width: 100, height: 500 });
    };

    afterEach(() => {
      vi.unstubAllGlobals();
    });

    it('clears the heart once the reacted row scrolls on screen', async () => {
      vi.stubGlobal('IntersectionObserver', undefined);
      const messages = new BehaviorSubject<ChatMessage[]>([outgoingText('m-1', 'mine', 1_700_000_000_000)]);
      renderRoom(makeSession(undefined, { messages }));
      const viewport = layOutMessageFlow(await rowOf('mine'));
      measureFromBoxes(viewport);
      await scrollViewportTo(viewport, 0);

      act(() => {
        messages.next([...messages.value, reactionOn('r-1', 'm-1', '👍', 1_700_000_001_000)]);
      });
      expect(await screen.findByTestId(TEST_IDS.chatUnreadReactionsButton)).toBeInTheDocument();

      viewport.scrollTop = 1500;
      await settleViewport(viewport);

      await waitFor(() => expect(screen.queryByTestId(TEST_IDS.chatUnreadReactionsButton)).not.toBeInTheDocument());
    });

    it('never lights the heart for a reaction on a row that is already on screen', async () => {
      vi.stubGlobal('IntersectionObserver', undefined);
      const messages = new BehaviorSubject<ChatMessage[]>([outgoingText('m-1', 'mine', 1_700_000_000_000)]);
      renderRoom(makeSession(undefined, { messages }));
      const viewport = layOutMessageFlow(await rowOf('mine'));
      measureFromBoxes(viewport);
      viewport.scrollTop = 1500;
      await settleViewport(viewport);

      act(() => {
        messages.next([...messages.value, reactionOn('r-1', 'm-1', '👍', 1_700_000_001_000)]);
      });
      await settleViewport(viewport);

      expect(screen.queryByTestId(TEST_IDS.chatUnreadReactionsButton)).not.toBeInTheDocument();
    });
  });

  it('counts no reaction that was already there when the room opened', async () => {
    const messages = new BehaviorSubject<ChatMessage[]>([
      outgoingText('m-1', 'mine', 1_700_000_000_000),
      reactionOn('r-1', 'm-1', '👍', 1_700_000_001_000),
    ]);
    renderRoom(makeSession(undefined, { messages }));
    const viewport = layOutMessageFlow(await rowOf('mine'));
    await settleViewport(viewport);

    expect(screen.queryByTestId(TEST_IDS.chatUnreadReactionsButton)).not.toBeInTheDocument();
  });

  it('starts a switched-to room fresh', async () => {
    const messages = new BehaviorSubject<ChatMessage[]>([incomingText('m-1', 'first', 1_700_000_000_000)]);
    const { rerender } = renderRoom(makeSession(undefined, { messages }));
    const viewport = layOutMessageFlow(await rowOf('first'));
    await scrollViewportTo(viewport, 0);
    act(() => {
      messages.next([...messages.value, incomingText('m-2', 'second', 1_700_000_001_000)]);
    });
    await screen.findByTestId(TEST_IDS.chatScrollToBottomButton);

    // ChatFullscreen swaps the session of a mounted Room, with no key.
    rerender(
      <TranslationProvider>
        <Room
          session={makeSession(undefined, {
            sessionId: 's2',
            messages: of([incomingText('n-1', 'other room', 1_700_000_002_000)]),
          })}
        />
      </TranslationProvider>,
    );
    const otherViewport = layOutMessageFlow(await rowOf('other room'));
    await settleViewport(otherViewport);

    // A fresh scroller follows the bottom, so nothing reads as scrolled up and nothing as unread.
    expect(screen.queryByTestId(TEST_IDS.chatScrollToBottomButton)).not.toBeInTheDocument();
  });
});
