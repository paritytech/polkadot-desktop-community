import { type ResizeHandleAxis } from 'react-grid-layout';

import { type MainDashboard, type WidgetSizeIconVariant } from './types';

// Layout grid constants
export const DEFAULT_RESIZE_HANDLES: ResizeHandleAxis[] = ['s'];
export const MAX_WIDGET_HEIGHT = 8;
// The dashboard of a user with no stored row: an empty board and no favourites.
export const EMPTY_MAIN: MainDashboard = { board: [], favorites: [] };

// Every card on the board is one column wide.
export const CARD_WIDTH = 1;

// Canonical grid footprint for each size variant — the single source of truth
// shared by the resize menu, the add-widget modal, and the size-hint-derived
// layout bounds in the service. These are real dashboard grid cells (cols × rows).
export const WIDGET_VARIANT_GRID_SIZE: Record<WidgetSizeIconVariant, { w: number; h: number }> = {
  small: { w: 1, h: 2 },
  medium: { w: 1, h: 4 },
  threeQuarters: { w: 1, h: 6 },
  large: { w: 1, h: 8 },
};

// A widget's declared `height` hints are size identifiers, NOT grid rows: each is a step of a quarter of the screen,
// and the widget lists the steps it supports. A screen is MAX_HEIGHT_HINT steps high, so a larger hint is a screen.
export const MAX_HEIGHT_HINT = 4;

export const HEIGHT_HINT_TO_VARIANT: Record<number, WidgetSizeIconVariant> = {
  1: 'small',
  2: 'medium',
  3: 'threeQuarters',
  4: 'large',
};

export const SIZE_VARIANT_ORDER: WidgetSizeIconVariant[] = ['small', 'medium', 'threeQuarters', 'large'];

// Bare label, not a full name: the dotNS suffix is the network's TLD and is only
// known at runtime, so callers derive `<label><tld>` through `baseNameOf`.
export const DEFAULT_DASHBOARD_WIDGET_PRODUCT_LABEL = 'browse';
