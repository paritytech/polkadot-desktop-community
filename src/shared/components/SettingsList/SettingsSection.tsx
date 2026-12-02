import { type PropsWithChildren, type ReactNode } from 'react';

import { cnTw } from '@/shared/utils';
import { SectionLabel } from '../SectionLabel/SectionLabel';

type Props = PropsWithChildren<{
  title?: ReactNode;
  meta?: ReactNode;
  layout?: 'plain' | 'list';
}>;

export const SettingsSection = ({ title, meta, layout = 'plain', children }: Props) => {
  return (
    <section className="flex flex-col gap-2">
      {title && meta ? (
        <div className="flex items-baseline justify-between gap-3">
          <SectionLabel>{title}</SectionLabel>
          <span className="px-1 text-xs text-chrome-muted">{meta}</span>
        </div>
      ) : title ? (
        <SectionLabel>{title}</SectionLabel>
      ) : null}
      <div
        className={cnTw('rounded-xl bg-chrome-well shadow-chrome-inset', layout === 'plain' && 'p-3', layout === 'list' && 'p-1')}
      >
        {children}
      </div>
    </section>
  );
};
