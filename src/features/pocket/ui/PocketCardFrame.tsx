import { type PropsWithChildren } from 'react';

// The iOS host draws every card in one 234 pt frame with a 24 pt radius on the design system's
// `bg.surface.container`, in the approval sheet and in the collection alike, and products author faces against that
// frame. The card keeps the iPhone card's 361 x 234 proportions at any width and its face scales with it, including in
// the wider settings preview, where it draws above 1:1 on purpose.
export const PocketCardFrame = ({ children }: PropsWithChildren) => (
  <div className="relative aspect-[361/234] w-full overflow-hidden rounded-3xl bg-ds-bg-surface-container text-ds-fg-primary">
    {children}
  </div>
);
