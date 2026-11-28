import { type PropsWithChildren } from 'react';

/** dot.li's section label: a group's caps heading. The level 2 heading under a `SurfaceHeader` title. */
export const SectionLabel = ({ children }: PropsWithChildren) => (
  <h3 className="px-1 text-2xs font-semibold tracking-[0.08em] text-chrome-muted uppercase">{children}</h3>
);
