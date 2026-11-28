import { type PropsWithChildren } from 'react';

type SectionLabelProps = PropsWithChildren<{ as?: 'h3' | 'div' }>;

/**
 * dot.li's section label: a group's caps heading. The level 2 heading under a `SurfaceHeader` title. `div` is for a label
 * inside a menu, where a heading is not an allowed child.
 */
export const SectionLabel = ({ as: Tag = 'h3', children }: SectionLabelProps) => (
  <Tag className="px-1 text-2xs font-semibold tracking-[0.08em] text-chrome-muted uppercase">{children}</Tag>
);
