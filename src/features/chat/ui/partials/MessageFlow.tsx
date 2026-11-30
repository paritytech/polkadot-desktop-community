import { type MouseEvent, type ReactNode, Fragment, useCallback, useEffect, useMemo, useState } from 'react';
import { useObservable } from 'react-rx';
import { type Observable, of } from 'rxjs';

import { EmptyState, MessageScroller, useMessageScrollerScrollable } from '@/shared/components';
import { useWindowFocus } from '@/shared/hooks';
import { MessagesSquareIcon } from '@/shared/icons';
import { TEST_IDS } from '@/shared/test-ids';
import { useTranslation } from '@/shared/translation';
import { cnTw } from '@/shared/utils';
import {
  type ChatMessage,
  type ChatSession,
  type MessagePosition,
  chatMessageService,
  useCurrentUserPeer,
  useMessageReactions,
  useToggleReaction,
} from '@/domains/chat';
import { useTruapiSession, useTruapiUserId } from '@/aggregates/truapi-runtime';
import { chatService } from '../../service';
import { type CallState, deriveCallStates } from '../helpers/callState';
import { deriveLatestEdits, getEditHistory, getPlainText } from '../helpers/message';

import { CallMessageBubble } from './CallMessageBubble';
import { CoinageTransferMessageBubble } from './CoinageTransferMessageBubble';
import { EditHistory } from './EditHistory';
import { ChatEventItem, DateSeparator, MessageBubble } from './MessageBubble';
import { MessageContextMenu } from './MessageContextMenu';
import { ScrollControls } from './ScrollControls';
import { TransferMessageBubble } from './TransferMessageBubble';

type ChatConversationViewProps = {
  session: ChatSession;
  onReply?(message: ChatMessage): void;
  onEdit?(message: ChatMessage, displayText: string): void;
  /** Rendered as the message scroller's first child: pass a sticky `SurfaceHeader` bar. */
  header?: ReactNode;
};

const NO_PEER_SEEN: Observable<MessagePosition | null> = of(null);

type ContextMenuState = {
  message: ChatMessage;
  position: { x: number; y: number };
};

export const MessageFlow = ({ session, onReply, onEdit, header }: ChatConversationViewProps) => {
  const { t } = useTranslation();

  const messages = useObservable(session.messages, []);
  const peerSeen = useObservable(session.peerSeen ?? NO_PEER_SEEN, null);
  // Event rows (contactAdded/leftChat) carry the peer's accountId as `peer.name`; resolve the
  // room's attested username instead so the event line matches the header and list.
  const peerName = chatService.formatPeerName(useObservable(session.name, ''), session.roomId);
  const userSession = useTruapiSession();
  const { data: currentUserPeer } = useCurrentUserPeer(
    useTruapiUserId(),
    userSession?.fullUsername ?? userSession?.liteUsername ?? '',
  );
  const messageReactions = useMessageReactions(messages);
  const onToggleReaction = useToggleReaction(session, messages);
  const messageMap = useMemo(() => new Map(messages.map(m => [m.messageId, m])), [messages]);

  const latestEdits = useMemo(() => deriveLatestEdits(messages), [messages]);
  const callStates = useMemo(() => deriveCallStates(messages), [messages]);

  const displayMessages = useMemo(() => messages.filter(m => chatMessageService.isStandaloneMessage(m.content)), [messages]);
  const groupedMessages = useGroupedMessages(displayMessages);

  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [editHistoryTarget, setEditHistoryTarget] = useState<ChatMessage | null>(null);

  const editHistoryEntries = useMemo(() => {
    if (!editHistoryTarget) return [];
    return getEditHistory(messages, editHistoryTarget.messageId);
  }, [messages, editHistoryTarget]);

  const hasMessages = groupedMessages.length > 0;

  const handleContextMenu = useCallback((e: MouseEvent, message: ChatMessage) => {
    e.preventDefault();
    setContextMenu({
      message,
      position: { x: e.clientX, y: e.clientY },
    });
  }, []);

  const handleCloseContextMenu = useCallback(() => {
    setContextMenu(null);
  }, []);

  const handleCopyText = useCallback((message: ChatMessage) => {
    if (message.content.type === 'text') {
      navigator.clipboard.writeText(message.content.text);
    }
  }, []);

  const handleViewEditHistory = useCallback((message: ChatMessage) => {
    setEditHistoryTarget(message);
  }, []);

  const handleCloseEditHistory = useCallback(() => {
    setEditHistoryTarget(null);
  }, []);

  return (
    <>
      <MessageScroller.Provider key={session.sessionId} autoScroll>
        <MessageScroller.Root>
          <MessageScroller.Viewport label={t('feature.chat.scroll.region')} stickyHeader={header ? 'bar' : undefined}>
            {header}
            {hasMessages ? (
              <MessageScroller.Content className="px-4 py-2">
                {groupedMessages.map(group => (
                  <Fragment key={group.date}>
                    <DateSeparator text={group.date} />
                    {group.messages.map((message, idx) => {
                      const { type } = message.content;

                      if (type === 'contactAdded' || type === 'leftChat') {
                        const text =
                          type === 'contactAdded'
                            ? message.status.direction === 'outgoing'
                              ? t('feature.chat.request.youApproved')
                              : t('feature.chat.request.peerApproved', { name: peerName })
                            : t('feature.chat.request.leftChat', { name: peerName });
                        return (
                          <MessageScroller.Item key={message.messageId} messageId={message.messageId}>
                            <ChatEventItem text={text} />
                          </MessageScroller.Item>
                        );
                      }

                      const nextMessage = group.messages[idx + 1];
                      const isLastInGroup =
                        !nextMessage ||
                        nextMessage.content.type === 'contactAdded' ||
                        nextMessage.content.type === 'leftChat' ||
                        nextMessage.status.direction !== message.status.direction;
                      const isMe = message.status.direction === 'outgoing';
                      const productId = message.peer.type === 'product' ? message.peer.productId : 'unknown-product';

                      if (message.content.type === 'transfer') {
                        const content = message.content;
                        const Bubble = content.kind === 'coinage' ? CoinageTransferMessageBubble : TransferMessageBubble;
                        return (
                          <MessageScroller.Item
                            key={message.messageId}
                            messageId={message.messageId}
                            className={cnTw('flex w-full flex-col py-0.5', { 'items-end': isMe, 'items-start': !isMe })}
                          >
                            <Bubble
                              message={message}
                              content={content}
                              isMe={isMe}
                              isSeen={chatMessageService.isSeenByPeer(message, peerSeen)}
                              onContextMenu={e => handleContextMenu(e, message)}
                            />
                          </MessageScroller.Item>
                        );
                      }

                      if (message.content.type === 'callSignal') {
                        const content = message.content;
                        const fallback: CallState = { kind: 'calling' };
                        const callState = callStates.get(message.messageId) ?? fallback;
                        return (
                          <MessageScroller.Item
                            key={message.messageId}
                            messageId={message.messageId}
                            className={cnTw('flex w-full flex-col py-0.5', { 'items-end': isMe, 'items-start': !isMe })}
                          >
                            <CallMessageBubble
                              message={message}
                              content={content}
                              state={callState}
                              isMe={isMe}
                              isSeen={chatMessageService.isSeenByPeer(message, peerSeen)}
                              onContextMenu={e => handleContextMenu(e, message)}
                            />
                          </MessageScroller.Item>
                        );
                      }

                      const quotedMessage = (() => {
                        if (message.content.type !== 'reply') return null;
                        const found = messageMap.get(message.content.messageId);
                        if (found && found.content.type !== 'reply') return found;
                        // Fall back to the embedded content copy when the original isn't found
                        // or when the lookup returns a reply (mismatched peer message IDs)
                        return { ...message, content: message.content.content };
                      })();
                      const quotedSenderName = quotedMessage
                        ? quotedMessage.status.direction === 'outgoing'
                          ? (currentUserPeer?.name ?? '')
                          : peerName
                        : undefined;
                      return (
                        <MessageScroller.Item
                          key={message.messageId}
                          messageId={message.messageId}
                          className={cnTw('flex w-full flex-col py-0.5', {
                            'items-end': isMe,
                            'items-start': !isMe,
                            'mb-6': (messageReactions.get(message.messageId)?.length ?? 0) > 0,
                          })}
                        >
                          <MessageBubble
                            productId={productId}
                            roomId={session.roomId}
                            message={message}
                            isMe={isMe}
                            isLastInGroup={isLastInGroup}
                            isSeen={chatMessageService.isSeenByPeer(message, peerSeen)}
                            quotedMessage={quotedMessage}
                            quotedSenderName={quotedSenderName}
                            reactions={messageReactions.get(message.messageId) ?? []}
                            editedText={latestEdits.get(message.messageId)?.text}
                            isEdited={latestEdits.has(message.messageId)}
                            onContextMenu={e => handleContextMenu(e, message)}
                            onToggleReaction={onToggleReaction}
                            onViewEditHistory={() => handleViewEditHistory(message)}
                          />
                        </MessageScroller.Item>
                      );
                    })}
                  </Fragment>
                ))}
              </MessageScroller.Content>
            ) : (
              <div className="flex grow flex-col px-4 py-2">
                <div
                  data-testid={TEST_IDS.chatNoMessagesPlaceholder}
                  className="flex flex-1 flex-col items-center justify-center"
                >
                  <EmptyState
                    icon={<MessagesSquareIcon />}
                    title={t('feature.chat.noMessages')}
                    description={t('feature.chat.sendMessageToBegin')}
                  />
                </div>
              </div>
            )}
          </MessageScroller.Viewport>
          <ScrollControls messages={displayMessages} reactions={messageReactions} />
        </MessageScroller.Root>
        <MarkAsReadAtBottom session={session} messages={displayMessages} />
      </MessageScroller.Provider>
      {contextMenu && (
        <MessageContextMenu
          message={contextMenu.message}
          position={contextMenu.position}
          isEdited={latestEdits.has(contextMenu.message.messageId)}
          onClose={handleCloseContextMenu}
          onReply={onReply}
          onEdit={
            onEdit
              ? msg => {
                  const editText = latestEdits.get(msg.messageId)?.text ?? getPlainText(msg.content);
                  onEdit(msg, editText);
                }
              : undefined
          }
          onCopyText={handleCopyText}
          onViewEditHistory={handleViewEditHistory}
          onToggleReaction={onToggleReaction}
        />
      )}
      {editHistoryTarget && (
        <EditHistory
          isOpen
          originalText={getPlainText(editHistoryTarget.content)}
          entries={editHistoryEntries}
          onClose={handleCloseEditHistory}
        />
      )}
    </>
  );
};

type MarkAsReadAtBottomProps = {
  session: ChatSession;
  messages: ChatMessage[];
};

const MarkAsReadAtBottom = ({ session, messages }: MarkAsReadAtBottomProps) => {
  const isAtBottom = !useMessageScrollerScrollable().end;
  const isWindowFocused = useWindowFocus();

  // A read sends a seen receipt (RFC 0006), and Seen means displayed: an unfocused window, or a view scrolled up
  // while new messages land below it, must not read.
  useEffect(() => {
    if (isWindowFocused && isAtBottom) session.markAsRead();
  }, [session, messages, isWindowFocused, isAtBottom]);

  return null;
};

type MessageGroup = {
  date: string;
  messages: ChatMessage[];
};

function useGroupedMessages(messages: ChatMessage[]) {
  const sortedMessages = useMemo(() => {
    return Array.from(messages).sort((a, b) => a.timestamp - b.timestamp);
  }, [messages]);

  return useMemo((): MessageGroup[] => {
    const groups: MessageGroup[] = [];
    let currentDate = '';
    let currentGroup: ChatMessage[] = [];

    const formatDate = (timestamp: number): string => {
      const date = new Date(timestamp);
      const today = new Date();
      const yesterday = new Date(today);
      yesterday.setDate(yesterday.getDate() - 1);

      if (date.toDateString() === today.toDateString()) {
        return 'Today';
      } else if (date.toDateString() === yesterday.toDateString()) {
        return 'Yesterday';
      } else {
        return date.toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric' });
      }
    };

    for (const message of sortedMessages) {
      const dateStr = formatDate(message.timestamp);
      if (dateStr !== currentDate) {
        if (currentGroup.length > 0) {
          groups.push({ date: currentDate, messages: currentGroup });
        }
        currentDate = dateStr;
        currentGroup = [message];
      } else {
        currentGroup.push(message);
      }
    }

    if (currentGroup.length > 0) {
      groups.push({ date: currentDate, messages: currentGroup });
    }

    return groups;
  }, [sortedMessages]);
}
