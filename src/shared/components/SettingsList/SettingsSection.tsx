import { type PropsWithChildren, type ReactNode } from 'react';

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
      {layout === 'list' ? (
        children
      ) : (
        <div className="rounded-xl bg-chrome-group p-3 outline -outline-offset-1 outline-chrome-line">{children}</div>
      )}
    </section>
  );
};
