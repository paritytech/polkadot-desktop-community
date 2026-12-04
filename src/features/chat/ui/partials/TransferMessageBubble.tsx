import { type MouseEvent } from 'react';

import { ChatBubble } from '@/shared/components';
import { ArrowDownIcon, ArrowUpIcon } from '@/shared/icons';
import { useTranslation } from '@/shared/translation';
import { amountToString, cnTw } from '@/shared/utils';
import { type ChatMessage, type TransferContent } from '@/domains/chat';
import { chatService } from '../../service';

import { StatusIcon } from './MessageBubble';

type Props = {
  message: ChatMessage;
  content: TransferContent;
  isMe: boolean;
  isSeen?: boolean;
  onContextMenu?: (e: MouseEvent<HTMLDivElement>) => void;
};

// Coinage payments are always native; chain configs currently ship empty
// `assets[]` so we cannot resolve the native symbol from the network domain.
// 10 = Polkadot/Paseo standard, matches the active environment.
const NATIVE_PRECISION = 10;

export const TransferMessageBubble = ({ message, content, isMe, isSeen = false, onContextMenu }: Props) => {
  const { t } = useTranslation();

  const formattedAmount = amountToString(content.amount, NATIVE_PRECISION);
  const headerLabel = isMe ? t('feature.chat.transfer.youSent') : t('feature.chat.transfer.received');
  const DirectionIcon = isMe ? ArrowUpIcon : ArrowDownIcon;
  const directionLabel = isMe ? t('feature.chat.transfer.sent') : t('feature.chat.transfer.received');

  return (
    <ChatBubble.Root direction={isMe ? 'outgoing' : 'incoming'} tail onContextMenu={onContextMenu}>
      <div className="flex flex-col items-start gap-2 ps-3 pe-2 pt-3 pb-2">
        <div className="flex w-full flex-col items-start gap-2 pe-1">
          <p className={cnTw('w-full text-sm', isMe ? 'text-chrome-on-inverted-muted' : 'text-chrome-muted')}>{headerLabel}</p>
          <div
            className={cnTw(
              'flex w-full flex-col items-center justify-center rounded-xl p-4',
              isMe ? 'bg-chrome-surface-nested-inverted' : 'bg-chrome-surface',
            )}
          >
            <p
              className={cnTw('text-3xl font-semibold whitespace-nowrap', isMe ? 'text-chrome-on-inverted' : 'text-chrome-text')}
            >
              {formattedAmount}
            </p>
          </div>
        </div>
        <div className="flex w-full items-center gap-1">
          <DirectionIcon className={cnTw('size-3 shrink-0', isMe ? 'text-chrome-on-inverted-muted' : 'text-chrome-muted')} />
          <p className={cnTw('text-sm whitespace-nowrap', isMe ? 'text-chrome-on-inverted-muted' : 'text-chrome-muted')}>
            {directionLabel}
          </p>
        </div>
        <div className="flex w-full justify-end">
          <ChatBubble.Meta>
            <span>{chatService.formatMessageDate(message.timestamp)}</span>
            {isMe && <StatusIcon status={message.status} isSeen={isSeen} className="size-3" />}
          </ChatBubble.Meta>
        </div>
      </div>
    </ChatBubble.Root>
  );
};
