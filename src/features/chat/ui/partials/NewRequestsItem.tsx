import { List } from '@/shared/components';
import { MessagesSquareIcon } from '@/shared/icons';
import { TEST_IDS } from '@/shared/test-ids';
import { useTranslation } from '@/shared/translation';

import { UnreadCount } from './UnreadCount';

type NewRequestsItemProps = {
  count: number;
  subtitle: string;
  onClick: VoidFunction;
};

export const NewRequestsItem = ({ count, subtitle, onClick }: NewRequestsItemProps) => {
  const { t } = useTranslation();

  return (
    <List.Item testId={TEST_IDS.chatNewRequestsItem} onClick={onClick}>
      <List.Icon>
        <MessagesSquareIcon />
      </List.Icon>
      <List.Label>{t('feature.chat.request.entryTitle')}</List.Label>
      {subtitle.length > 0 ? (
        <List.Description>
          <span>{subtitle}</span>
        </List.Description>
      ) : null}
      <List.Meta>
        <UnreadCount count={count} />
      </List.Meta>
    </List.Item>
  );
};
