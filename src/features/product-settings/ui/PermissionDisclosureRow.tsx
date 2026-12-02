import { type ReactNode } from 'react';

import { List } from '@/shared/components';
import { TEST_IDS } from '@/shared/test-ids';
import { type PermissionStatus } from '@/domains/product';
import { PermissionStatusControl } from '@/widgets/Permission';

type Entry = {
  key: string;
  label: string;
  status: PermissionStatus;
};

type Props = {
  icon: ReactNode;
  label: string;
  description: string;
  countLabel: string;
  entries: Entry[];
  accessLabel: (entryLabel: string) => string;
  onStatusChange: (key: string, status: PermissionStatus) => void;
};

export const PermissionDisclosureRow = ({
  icon,
  label,
  description,
  countLabel,
  entries,
  accessLabel,
  onStatusChange,
}: Props) => (
  <List.Disclosure
    testId={TEST_IDS.permissionRow}
    details={entries.map(entry => (
      <List.Item
        key={entry.key}
        testId={TEST_IDS.permissionRow}
        action={
          <PermissionStatusControl
            label={accessLabel(entry.label)}
            value={entry.status}
            onChange={status => onStatusChange(entry.key, status)}
          />
        }
      >
        <List.Label>{entry.label}</List.Label>
      </List.Item>
    ))}
  >
    <List.Icon>{icon}</List.Icon>
    <List.Label>{label}</List.Label>
    <List.Description>{description}</List.Description>
    <List.Meta>{countLabel}</List.Meta>
  </List.Disclosure>
);
