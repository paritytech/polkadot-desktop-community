import { useState } from 'react';
import { FormattedMessage } from 'react-intl';

import { TrashIcon } from '@/shared/icons';
import { TEST_IDS } from '@/shared/test-ids';
import { useTranslation } from '@/shared/translation';
import { type P2PChatRequest } from '@/domains/chat';
import { chatService } from '../../service';

import { DateSeparator } from './MessageBubble';
import { RequestConfirmDialog } from './RequestConfirmDialog';
import { RequestRoomHeader } from './RequestRoomHeader';
import { RequestRoomNotice, boldName } from './RequestRoomNotice';
import { RoomPane } from './RoomPane';

type Props = {
  request: P2PChatRequest;
  onCancel: (request: P2PChatRequest) => Promise<void>;
};

export const OutgoingPendingRoom = ({ request, onCancel }: Props) => {
  const { t } = useTranslation();
  const [confirmingCancel, setConfirmingCancel] = useState(false);
  const name = chatService.formatPeerName(request.peerUsername, request.peerId);
  const sentAt = new Date(request.timestamp);
  const dayLabel =
    sentAt.toDateString() === new Date().toDateString()
      ? t('feature.chat.request.today')
      : sentAt.toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric' });

  const handleConfirm = async () => {
    setConfirmingCancel(false);
    await onCancel(request);
  };

  return (
    <div className="flex min-w-111 flex-1">
      <RoomPane>
        <div className="flex min-h-0 flex-1 scroll-below-header-12 flex-col overflow-y-auto">
          <RequestRoomHeader
            sticky
            name={name}
            actionIcon={<TrashIcon />}
            actionLabel={t('feature.chat.request.cancelRequest')}
            onAction={() => setConfirmingCancel(true)}
          />

          <div className="flex flex-col gap-1 px-4 py-4">
            <DateSeparator text={dayLabel} />
            <div className="flex w-full items-center justify-center py-2">
              <span className="text-center text-xs font-medium text-fg-secondary">
                <FormattedMessage id="feature.chat.request.youSent" values={{ b: boldName }} />
              </span>
            </div>
            {request.welcomeMessage && (
              <div className="flex w-full flex-col items-end">
                <div className="max-w-130 rounded-2xl bg-bg-surface-container-inverted px-3 pt-2 pb-3">
                  <p className="text-base text-fg-primary-inverted">{request.welcomeMessage}</p>
                </div>
              </div>
            )}
          </div>
        </div>

        <RequestRoomNotice textId="feature.chat.request.waitForAccept" name={name} />

        <RequestConfirmDialog
          isOpen={confirmingCancel}
          title={t('feature.chat.request.cancelTitle')}
          description={t('feature.chat.request.cancelBody', { name })}
          cancelLabel={t('feature.chat.request.keepRequest')}
          confirmLabel={t('feature.chat.request.cancelRequest')}
          testId={TEST_IDS.chatCancelRequestDialog}
          confirmTestId={TEST_IDS.chatCancelRequestDialogConfirm}
          onClose={() => setConfirmingCancel(false)}
          onConfirm={handleConfirm}
        />
      </RoomPane>
    </div>
  );
};
