import { type ReactNode } from 'react';

import { List } from '@/shared/components';

type Props = {
  rows: { icon: ReactNode; label: string; description?: string }[];
};

export const StepRows = ({ rows }: Props) => (
  <div className="-mx-3 flex flex-col">
    {rows.map((row, index) => (
      // eslint-disable-next-line react/no-array-index-key -- static list
      <List.Item key={index}>
        <List.Icon>{row.icon}</List.Icon>
        <List.Label>{row.label}</List.Label>
        {row.description ? <List.Description>{row.description}</List.Description> : null}
      </List.Item>
    ))}
  </div>
);
