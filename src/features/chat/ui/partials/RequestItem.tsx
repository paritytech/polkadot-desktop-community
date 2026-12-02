import { Avatar, IconButton, List } from '@/shared/components';
import { XIcon } from '@/shared/icons';
import { TEST_IDS } from '@/shared/test-ids';
import { useTranslation } from '@/shared/translation';
import { type P2PChatRequest, p2pService } from '@/domains/chat';
import { chatService } from '../../service';

type RequestItemProps = {
  request: P2PChatRequest;
  selected: boolean;
  hideByDefault: boolean;
  onSelect: VoidFunction;
  onDecline: VoidFunction;
};

export const RequestItem = ({ request, selected, hideByDefault, onSelect, onDecline }: RequestItemProps) => {
  const { t } = useTranslation();
  const name = chatService.formatPeerName(request.peerUsername, request.peerId);
  const isHidden = p2pService.isRequestMessageHidden(request, hideByDefault);
  const preview = isHidden || !request.welcomeMessage ? t('feature.chat.request.messageHidden') : request.welcomeMessage;

  return (
    <List.Item
      selected={selected}
      testId={TEST_IDS.chatRequestItem}
      action={
        <IconButton size="sm" label={t('feature.chat.request.decline')} onClick={onDecline}>
          <XIcon />
        </IconButton>
      }
      onClick={onSelect}
    >
      <List.Icon>
        <Avatar label={name} size="32" />
      </List.Icon>
      <List.Label>{name}</List.Label>
      <List.Description>
        <span>{preview}</span>
      </List.Description>
    </List.Item>
  );
};
