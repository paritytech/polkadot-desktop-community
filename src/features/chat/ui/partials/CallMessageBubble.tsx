import { type MouseEvent } from 'react';

import { ChatBubble } from '@/shared/components';
import { useAnyOf } from '@/shared/di';
import { ArrowDownLeftIcon, ArrowUpRightIcon, PhoneIcon, VideoIcon } from '@/shared/icons';
import { useTranslation } from '@/shared/translation';
import { cnTw } from '@/shared/utils';
import { type CallSignalContent, type ChatMessage } from '@/domains/chat';
import { canPlaceCallAnyOf } from '../../di';
import { chatService } from '../../service';
import { type CallState, callTitleKey } from '../helpers/callState';

import { StatusIcon } from './MessageBubble';

type Props = {
  message: ChatMessage;
  content: CallSignalContent;
  state: CallState;
  isMe: boolean;
  isSeen?: boolean;
  onContextMenu?: (e: MouseEvent<HTMLDivElement>) => void;
};

export const CallMessageBubble = ({ message, content, state, isMe, isSeen = false, onContextMenu }: Props) => {
  const { t } = useTranslation();
  const canPlaceCall = useAnyOf(canPlaceCallAnyOf);
  const isVideo = content.purpose === 'video';

  const title = t(callTitleKey(state, isMe, isVideo));
  const subtitle = subtitleFor(state, isMe, canPlaceCall, t);
  const isMissedOrDeclined = state.kind === 'missed';

  const CallIcon = isVideo ? VideoIcon : PhoneIcon;
  const StatusArrow = isMissedOrDeclined ? ArrowDownLeftIcon : ArrowUpRightIcon;
  const statusArrowColor = isMissedOrDeclined ? 'text-chrome-err-text' : 'text-chrome-ok';

  return (
    <ChatBubble.Root direction={isMe ? 'outgoing' : 'incoming'} onContextMenu={onContextMenu}>
      <div className="flex w-full items-end justify-between gap-2 ps-3 pe-2 pt-1.5 pb-1.5">
        <div className="flex items-center gap-2 py-0.5 pe-2">
          <div
            className={cnTw(
              'flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full',
              isMe ? 'bg-chrome-surface-nested-inverted' : 'bg-chrome-surface',
            )}
          >
            <CallIcon className={cnTw('size-5', isMe ? 'text-chrome-on-inverted' : 'text-chrome-text')} />
          </div>
          <div className="flex flex-col items-start justify-center">
            <p className={cnTw('text-base whitespace-nowrap', isMe ? 'text-chrome-on-inverted' : 'text-chrome-text')}>{title}</p>
            <div className="flex items-center gap-0.5">
              <StatusArrow className={cnTw('size-4 shrink-0', statusArrowColor)} />
              <p
                className={cnTw(
                  'text-xs font-medium whitespace-nowrap',
                  isMe ? 'text-chrome-on-inverted-muted' : 'text-chrome-muted',
                )}
              >
                {subtitle}
              </p>
            </div>
          </div>
        </div>
        <ChatBubble.Meta>
          <span>{chatService.formatMessageDate(message.timestamp)}</span>
          {isMe && <StatusIcon status={message.status} isSeen={isSeen} className="size-3" />}
        </ChatBubble.Meta>
      </div>
    </ChatBubble.Root>
  );
};

type Translate = ReturnType<typeof useTranslation>['t'];

function subtitleFor(state: CallState, isMe: boolean, canPlaceCall: boolean, t: Translate): string {
  switch (state.kind) {
    case 'calling':
      return canPlaceCall ? t('feature.chat.call.subtitle.tapToCall') : t('feature.chat.call.subtitle.openToCall');
    case 'active':
      return canPlaceCall ? t('feature.chat.call.subtitle.tapToReturn') : t('feature.chat.call.subtitle.openToReturn');
    case 'finished':
      return chatService.formatCallDuration(state.durationMs);
    case 'missed':
      return canPlaceCall ? t('feature.chat.call.subtitle.tapToCallBack') : t('feature.chat.call.subtitle.openToCallBack');
    case 'cancelled':
      // Figma uses "again" for outgoing cancellations vs "back" when the contact cancelled.
      if (isMe) {
        return canPlaceCall ? t('feature.chat.call.subtitle.tapToCallAgain') : t('feature.chat.call.subtitle.openToCallAgain');
      }

      return canPlaceCall ? t('feature.chat.call.subtitle.tapToCallBack') : t('feature.chat.call.subtitle.openToCallBack');
  }
}
