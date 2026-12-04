import { type PropsWithChildren } from 'react';

import { POCKET_CARD_FONT_SIZE } from '../constants';

// A card is a pass as Apple Wallet draws one: its width comes from where it sits, its height from the face the product
// drew, and every length on it, the 24 pt corner radius of the iOS card included, scales from one font size that
// follows its width. Its children share one grid cell, so a cover laid over the face is as tall as the taller of the two.
export const PocketCardFrame = ({ children }: PropsWithChildren) => (
  <div className="@container w-full">
    <div
      className="relative grid overflow-hidden rounded-[1.5em] bg-ds-bg-surface-container text-ds-fg-primary *:col-start-1 *:row-start-1"
      style={{ fontSize: POCKET_CARD_FONT_SIZE }}
    >
      {children}
    </div>
  </div>
);
