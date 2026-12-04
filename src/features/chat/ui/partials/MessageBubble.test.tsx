// @vitest-environment happy-dom

import { render, screen, waitFor } from '@testing-library/react';
import { type FC, type SVGProps } from 'react';
import { describe, expect, it } from 'vitest';

import { CheckCheckIcon, CheckIcon, ClockIcon } from '@/shared/icons';
import { TEST_IDS } from '@/shared/test-ids';
import { TranslationProvider } from '@/shared/translation';
import { type ChatMessage, type ChatMessageStatus } from '@/domains/chat';
import { chatService } from '../../service';

import { MessageBubble, StatusIcon } from './MessageBubble';

const markupOf = (Icon: FC<SVGProps<SVGSVGElement>>) => render(<Icon />).container.querySelector('svg')?.innerHTML;
const iconMarkups = (container: HTMLElement) => Array.from(container.querySelectorAll('svg'), svg => svg.innerHTML);

const outgoing = (state: 'new' | 'sent' | 'delivered'): ChatMessageStatus => ({ direction: 'outgoing', state });

describe('StatusIcon', () => {
  it('shows a clock for an outgoing new message', () => {
    const { container } = render(<StatusIcon status={outgoing('new')} />);

    expect(iconMarkups(container)).toContain(markupOf(ClockIcon));
  });

  it.each(['sent', 'delivered'] as const)('shows one check for an outgoing %s message', state => {
    const { container } = render(<StatusIcon status={outgoing(state)} />);

    expect(iconMarkups(container)).toContain(markupOf(CheckIcon));
    expect(iconMarkups(container)).not.toContain(markupOf(CheckCheckIcon));
  });

  it('shows a double check for a seen outgoing message', () => {
    const { container } = render(<StatusIcon status={outgoing('delivered')} isSeen />);

    expect(iconMarkups(container)).toContain(markupOf(CheckCheckIcon));
  });

  it('renders nothing for an incoming message', () => {
    const { container } = render(<StatusIcon status={{ direction: 'incoming', state: 'seen' }} isSeen />);

    expect(container.querySelector('svg')).toBeNull();
  });
});

describe('MessageBubble', () => {
  const message: ChatMessage = {
    messageId: 'm-1',
    sessionId: 'session-1',
    peer: { type: 'p2p', accountId: '0xpeer', name: 'Alice' },
    timestamp: 1_700_000_000_000,
    content: { type: 'text', text: 'hello' },
    status: outgoing('delivered'),
  };

  it('shows a double check on my message the peer has seen', async () => {
    const linked: ChatMessage = { ...message, content: { type: 'text', text: 'open coff3r.dot' } };
    const { container } = render(
      <TranslationProvider>
        <MessageBubble productId="p" roomId="r" message={linked} isMe isSeen />
      </TranslationProvider>,
    );

    await screen.findByTestId(TEST_IDS.chatMessageLink);
    expect(iconMarkups(container)).toContain(markupOf(CheckCheckIcon));
  });

  it('draws the quoted card of my reply in the inverted tone', async () => {
    const quoted: ChatMessage = { ...message, messageId: 'm-0', content: { type: 'text', text: 'the original' } };

    render(
      <TranslationProvider>
        <MessageBubble productId="p" roomId="r" message={message} isMe quotedMessage={quoted} quotedSenderName="Alice" />
      </TranslationProvider>,
    );

    const quotedText = await screen.findByText('the original');
    expect(quotedText.closest('.bg-bg-surface-nested-inverted')).not.toBeNull();
  });

  it('keeps the quoted card 4px inside my reply', async () => {
    const quoted: ChatMessage = { ...message, messageId: 'm-0', content: { type: 'text', text: 'the original' } };

    render(
      <TranslationProvider>
        <MessageBubble productId="p" roomId="r" message={message} isMe quotedMessage={quoted} quotedSenderName="Alice" />
      </TranslationProvider>,
    );

    const quotedText = await screen.findByText('the original');
    expect(quotedText.closest('.px-1.pt-1')).not.toBeNull();
  });

  it('puts the status mark beside the time', async () => {
    render(
      <TranslationProvider>
        <MessageBubble productId="p" roomId="r" message={message} isMe isSeen />
      </TranslationProvider>,
    );

    const time = await screen.findByText(chatService.formatMessageDate(message.timestamp));
    expect(time.parentElement?.querySelector(':scope > svg')).not.toBeNull();
  });

  it('gives a custom message a phone-width box', async () => {
    const custom: ChatMessage = {
      ...message,
      content: { type: 'custom', messageType: 'coffee-order', payload: new Uint8Array([1]) },
    };
    const { container } = render(
      <TranslationProvider>
        <MessageBubble productId="p" roomId="r" message={custom} isMe={false} />
      </TranslationProvider>,
    );

    await waitFor(() => {
      expect(container.firstElementChild).toHaveClass('relative', 'w-full', 'max-w-90.25', 'text-base');
    });
  });
});
