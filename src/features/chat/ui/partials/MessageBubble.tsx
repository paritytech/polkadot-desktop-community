import { type RenderContext } from '@parity/truapi';
import { type MouseEvent, useMemo } from 'react';

import { BlurhashCanvas, ChatBubble } from '@/shared/components';
import { CheckCheckIcon, CheckIcon, ClockIcon } from '@/shared/icons';
import { TEST_IDS } from '@/shared/test-ids';
import { useTranslation } from '@/shared/translation';
import { type ChatMessage, type ChatMessageStatus, type ReactionAggregate } from '@/domains/chat';
import { ProductRenderedBody } from '@/widgets/ProductRenderedBody';
import { chatService } from '../../service';
import { getMessagePreview, getPlainText } from '../helpers/message';

import { AttachmentRenderer } from './AttachmentRenderer';
import { MessageText } from './MessageText';
import { QuotedMessage } from './QuotedMessage';
import { ReactionPills } from './ReactionPills';

type MessageBubbleProps = {
  productId: string;
  roomId: string;
  message: ChatMessage;
  isMe: boolean;
  isSeen?: boolean;
  isLastInGroup?: boolean;
  quotedMessage?: ChatMessage | null;
  quotedSenderName?: string;
  reactions?: ReactionAggregate[];
  editedText?: string;
  isEdited?: boolean;
  onContextMenu?: (e: MouseEvent<HTMLDivElement>) => void;
  onToggleReaction?: (messageId: string, emoji: string) => void;
  onViewEditHistory?: VoidFunction;
};

export const StatusIcon = ({
  status,
  isSeen = false,
  className,
}: {
  status: ChatMessageStatus;
  isSeen?: boolean;
  className?: string;
}) => {
  if (status.direction === 'incoming') return null;
  // Matches the Android client: one check for sent and delivered, a double check only for Seen.
  if (isSeen) return <CheckCheckIcon className={className} />;
  switch (status.state) {
    case 'new':
      return <ClockIcon className={className} />;
    case 'sent':
    case 'delivered':
      return <CheckIcon className={className} />;
  }
};

export const MessageBubble = ({
  productId,
  roomId,
  message,
  isMe,
  isSeen = false,
  isLastInGroup,
  quotedMessage,
  quotedSenderName,
  reactions = [],
  editedText,
  isEdited,
  onContextMenu,
  onToggleReaction,
  onViewEditHistory,
}: MessageBubbleProps) => {
  const { t } = useTranslation();

  const customMessageType = message.content.type === 'custom' ? message.content.messageType : null;
  const renderContext = useMemo<RenderContext | null>(
    () =>
      customMessageType === null
        ? null
        : { tag: 'ChatMessage', value: { roomId, messageId: message.messageId, messageType: customMessageType } },
    [roomId, message.messageId, customMessageType],
  );

  const quotedAttachment = quotedMessage?.content.type === 'richText' ? quotedMessage.content.attachments?.[0] : undefined;
  // string → media thumbnail (blurhash, possibly empty); null → no media, no thumbnail box.
  const quotedBlurhash =
    quotedAttachment?.meta.type === 'image' || quotedAttachment?.meta.type === 'video'
      ? (quotedAttachment.meta.blurhash ?? '')
      : null;

  if (message.content.type === 'custom' && renderContext) {
    return (
      // The tree scales with its container, which takes its width from here: at most the phone's 361 px, so a product
      // draws 1:1 at most. The message fills its box with its content leading, as iOS's ProductWidgetChatView does.
      <div className="relative w-full max-w-90.25" onContextMenu={onContextMenu}>
        <ProductRenderedBody productId={productId} context={renderContext} payload={message.content.payload} />
        {reactions.length > 0 && (
          <div className="absolute start-3 -bottom-6">
            <ReactionPills
              reactions={reactions}
              isMe={isMe}
              onToggleReaction={emoji => onToggleReaction?.(message.messageId, emoji)}
            />
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="relative">
      <ChatBubble.Root
        direction={isMe ? 'outgoing' : 'incoming'}
        tail={isLastInGroup}
        testId={TEST_IDS.chatMessageBubble}
        onContextMenu={onContextMenu}
      >
        {quotedMessage ? (
          <div className="px-1 pt-1">
            <QuotedMessage
              tone={isMe ? 'inverted' : 'default'}
              title={quotedSenderName}
              text={getMessagePreview(quotedMessage)}
              media={
                quotedBlurhash !== null ? (
                  <div className="aspect-square shrink-0 self-stretch overflow-hidden rounded-md border border-stroke-primary">
                    <BlurhashCanvas hash={quotedBlurhash} className="size-full object-cover" />
                  </div>
                ) : null
              }
            />
          </div>
        ) : null}
        {message.content.type === 'richText' && message.content.attachments && message.content.attachments.length > 0 && (
          <div className="px-3 pt-2">
            <AttachmentRenderer attachments={message.content.attachments} isMe={isMe} />
          </div>
        )}
        <ChatBubble.Body
          meta={
            <ChatBubble.Meta>
              {isEdited && (
                <button type="button" className="pressable hover:underline" onClick={onViewEditHistory}>
                  {t('feature.chat.edited')}
                </button>
              )}
              <span>{chatService.formatMessageDate(message.timestamp)}</span>
              {isMe && <StatusIcon status={message.status} isSeen={isSeen} className="size-3" />}
            </ChatBubble.Meta>
          }
        >
          <MessageText text={editedText ?? getPlainText(message.content)} />
        </ChatBubble.Body>
      </ChatBubble.Root>
      {reactions.length > 0 && (
        <div className="absolute start-3 -bottom-6">
          <ReactionPills
            reactions={reactions}
            isMe={isMe}
            onToggleReaction={emoji => onToggleReaction?.(message.messageId, emoji)}
          />
        </div>
      )}
    </div>
  );
};

type ChatEventItemProps = {
  text: string;
};

export const ChatEventItem = ({ text }: ChatEventItemProps) => (
  <div className="relative flex w-full items-center justify-center py-2">
    <div className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-stroke-secondary" />
    <span className="relative rounded-full bg-bg-surface-main px-3 py-1 text-center text-xs font-medium text-fg-secondary">
      {text}
    </span>
  </div>
);

type DateSeparatorProps = {
  text: string;
};

export const DateSeparator = ({ text }: DateSeparatorProps) => (
  <div data-testid={TEST_IDS.chatDateSeparator} className="flex w-full items-center justify-center py-2">
    <span className="text-center text-xs font-medium text-fg-secondary">{text}</span>
  </div>
);
