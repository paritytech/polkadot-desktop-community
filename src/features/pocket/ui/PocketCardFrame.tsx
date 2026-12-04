import { type PropsWithChildren } from 'react';

// A card is a pass as Apple Wallet draws one: its width comes from where it sits, its height from the face the product
// drew, and its corner keeps the iOS card's geometry, a 24 pt radius on a 361 pt card, at any width, as the face scales
// with that width too. Its children share one grid cell, so a cover laid over the face is as tall as the taller of the two.
export const PocketCardFrame = ({ children }: PropsWithChildren) => (
  <div className="@container w-full">
    <div className="relative grid overflow-hidden rounded-[calc(100cqw*24/361)] bg-ds-bg-surface-container text-ds-fg-primary *:col-start-1 *:row-start-1">
      {children}
    </div>
  </div>
);
