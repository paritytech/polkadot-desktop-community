import { type PropsWithChildren } from 'react';

// The iOS host draws every card in one 234 pt frame with a 24 pt radius on `bgSurfaceContainer`, in the approval sheet
// and in the collection alike, and products author faces against that frame. The ground is the design system's
// `bg.surface.container`, as on iOS. 232 px is the nearest 4 px step.
export const PocketCardFrame = ({ children }: PropsWithChildren) => (
  <div className="relative h-58 w-full overflow-hidden rounded-3xl bg-ds-bg-surface-container text-ds-fg-primary">{children}</div>
);
