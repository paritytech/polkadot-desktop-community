import { type PropsWithChildren } from 'react';

import { POCKET_CARD_FONT_SIZE, POCKET_CARD_THEME } from '../constants';

// A card is a pass as Apple Wallet draws one: its width comes from where it sits, and every length on it scales from one
// font size that follows that width, the metric a product's face scales from. Products author faces against the iOS
// card, 234 pt high with a 24 pt radius at 16 pt, so the card is at least that high and a face that fills it keeps its
// spacing; a taller face makes a taller card. Its children share one grid cell, so a cover laid over the face is as tall
// as the card. Its 24 pt corner is continuous, as SwiftUI draws it: 1.25 times the radius on Chromium's
// `superellipse(1.4)`, the fit `RendererTree` uses for every rounded shape a product draws.
export const PocketCardFrame = ({ children }: PropsWithChildren) => (
  <div className="@container w-full">
    <div
      className="relative grid min-h-[14.625em] overflow-hidden rounded-[1.875em] bg-ds-bg-surface-container text-ds-fg-primary [corner-shape:superellipse(1.4)] *:col-start-1 *:row-start-1"
      style={{ fontSize: POCKET_CARD_FONT_SIZE }}
      data-ds-theme={POCKET_CARD_THEME}
    >
      {children}
    </div>
  </div>
);
