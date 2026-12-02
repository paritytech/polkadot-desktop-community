import { List } from '@/shared/components';

export const ChatItemSkeleton = () => (
  <List.Item>
    <List.Icon>
      <span className="size-8 animate-pulse rounded-full bg-bg-action-secondary" />
    </List.Icon>
    <List.Label>
      <span className="block h-5 w-24 animate-pulse rounded bg-bg-action-secondary" />
    </List.Label>
    <List.Description>
      <span className="block h-4 w-32 animate-pulse rounded bg-bg-action-secondary" />
    </List.Description>
  </List.Item>
);
