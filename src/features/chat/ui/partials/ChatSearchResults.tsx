import { Avatar, EmptyState, List } from '@/shared/components';
import { SearchXIcon } from '@/shared/icons';
import { useTranslation } from '@/shared/translation';
import { type ChatMessage, chatMessageService } from '@/domains/chat';
import { chatService } from '../../service';
import { highlightMatch } from '../helpers/highlight';

type Props = {
  query: string;
  results: ChatMessage[];
  activeMessageId: string | null;
  peerName: string;
  currentUserName: string;
  onSelect(message: ChatMessage): void;
};

export const ChatSearchResults = ({ query, results, activeMessageId, peerName, currentUserName, onSelect }: Props) => {
  const { t } = useTranslation();

  if (results.length === 0) {
    return <EmptyState icon={<SearchXIcon />} title={t('feature.chat.inChatSearch.noMatches')} />;
  }

  return (
    <div className="flex-1 overflow-y-auto">
      {results.map(message => {
        const name = (message.status.direction === 'outgoing' ? currentUserName : peerName) || t('common.status.unknownUser');
        const text = chatMessageService.getSearchableText(message.content);
        return (
          <List.Item key={message.messageId} selected={activeMessageId === message.messageId} onClick={() => onSelect(message)}>
            <List.Icon>
              <Avatar label={name} size="32" />
            </List.Icon>
            <List.Label>{name}</List.Label>
            <List.Description>
              <span>{highlightMatch(text, query)}</span>
            </List.Description>
            <List.Meta>{chatService.formatLastMessageDate(message.timestamp)}</List.Meta>
          </List.Item>
        );
      })}
    </div>
  );
};
