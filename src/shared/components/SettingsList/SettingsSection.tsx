import { type PropsWithChildren, type ReactNode } from 'react';

import { cnTw } from '@/shared/utils';
import { SectionLabel } from '../SectionLabel/SectionLabel';

type Props = PropsWithChildren<
  { layout?: 'plain' | 'list' } & ({ title: ReactNode; meta?: ReactNode } | { title?: undefined; meta?: never })
>;

export const SettingsSection = ({ title, meta, layout = 'plain', children }: Props) => {
  return (
    <section className="flex flex-col gap-2">
      {title ? (
        <div className="flex items-baseline justify-between gap-3">
          <SectionLabel>{title}</SectionLabel>
          {meta ? <span className="px-1 text-xs text-chrome-muted">{meta}</span> : null}
        </div>
      ) : null}
      <div
        className={cnTw(
          'rounded-xl bg-chrome-well shadow-chrome-inset',
          layout === 'plain' && 'p-3',
          layout === 'list' && 'overflow-hidden',
        )}
      >
        {children}
      </div>
    </section>
  );
};
