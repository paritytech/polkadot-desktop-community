import { type ReactNode } from 'react';

import { ListItem } from '@/shared/components';

type Props = {
  rows: { icon: ReactNode; label: string; description?: string }[];
};

export const StepRows = ({ rows }: Props) => (
  <div className="-mx-3 flex flex-col">
    {rows.map((row, index) => (
      <ListItem
        // eslint-disable-next-line react/no-array-index-key -- static list
        key={index}
        icon={row.icon}
        label={row.label}
        description={row.description}
      />
    ))}
  </div>
);
