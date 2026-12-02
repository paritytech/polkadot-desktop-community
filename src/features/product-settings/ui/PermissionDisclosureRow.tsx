import { type ReactNode, useId, useState } from 'react';

import { Button, ListItem } from '@/shared/components';
import { ChevronDownIcon } from '@/shared/icons';
import { TEST_IDS } from '@/shared/test-ids';
import { cnTw } from '@/shared/utils';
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
}: Props) => {
  const [open, setOpen] = useState(false);
  const listId = useId();

  return (
    <>
      <ListItem
        testId={TEST_IDS.permissionRow}
        icon={icon}
        label={label}
        description={description}
        action={
          <Button
            variant="ghost"
            size="md"
            aria-expanded={open}
            aria-controls={listId}
            onClick={() => setOpen(previous => !previous)}
          >
            {countLabel}
            <ChevronDownIcon
              className={cnTw('text-chrome-muted transition-transform motion-reduce:transition-none', open && 'rotate-180')}
            />
          </Button>
        }
      />
      <div id={listId} hidden={!open} className="ms-13 flex flex-col">
        {entries.map(entry => (
          <ListItem
            key={entry.key}
            testId={TEST_IDS.permissionRow}
            label={entry.label}
            action={
              <PermissionStatusControl
                label={accessLabel(entry.label)}
                value={entry.status}
                onChange={status => onStatusChange(entry.key, status)}
              />
            }
          />
        ))}
      </div>
    </>
  );
};
