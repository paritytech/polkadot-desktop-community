import { Avatar, List } from '@/shared/components';
import { TimerIcon } from '@/shared/icons';
import { TEST_IDS } from '@/shared/test-ids';
import { type P2PChatRequest } from '@/domains/chat';
import { chatService } from '../../service';

type OutgoingRequestItemProps = {
  request: P2PChatRequest;
  selected: boolean;
  onClick: VoidFunction;
};

export const OutgoingRequestItem = ({ request, selected, onClick }: OutgoingRequestItemProps) => {
  const name = request.peerUsername ?? `${request.peerId.slice(0, 12)}...`;
  const time = chatService.formatChatListTime(request.timestamp);

  return (
    <List.Item selected={selected} testId={TEST_IDS.chatOutgoingRequestItem} onClick={onClick}>
      <List.Icon>
        <Avatar label={name} size="32" />
      </List.Icon>
      <List.Label>{name}</List.Label>
      {request.welcomeMessage ? (
        <List.Description>
          <span>{request.welcomeMessage}</span>
        </List.Description>
      ) : null}
      <List.Meta>
        <span className="flex items-center gap-1">
          <TimerIcon className="size-3" />
          {time}
        </span>
      </List.Meta>
    </List.Item>
  );
};
