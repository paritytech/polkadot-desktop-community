import { type ResizeHandleAxis } from 'react-grid-layout';

export type WidgetSizeKey = 'ICON' | 'HALF' | 'FULL';

export type WidgetSizeIconVariant = 'small' | 'medium' | 'threeQuarters' | 'large';

// The size hints a widget declares it supports, as fed into the dashboard grid.
// `height` lists sizes in steps of a quarter screen (1 small, 2 medium, 3 three quarters, 4 large), not grid rows. The product
// manifest produces a structurally compatible shape, but this is the
// dashboard-layout-owned input contract — the domain interprets these hints into
// its own `WidgetSizeIconVariant`s.
export type WidgetSizeHints = {
  height: number[];
};

// Which sizes a widget can take, read from its size hints: `pending` while the
// hints are not loaded yet, `unsupported` when they name no size.
export type WidgetSizeSupport =
  { status: 'pending' } | { status: 'unsupported' } | { status: 'supported'; sizes: WidgetSizeIconVariant[] };

// Layout rules govern resize/placement constraints for one card. Each card kind
// contributes these via DI; the dashboard treats the result as opaque from the
// layout-math side. These are semantic constraints — how a consumer surfaces
// them (a size menu, a picker, hiding an empty section) is the feature's call.
export type DashboardCardLayoutRules = {
  minH?: number;
  maxH?: number;
  // The sizes this card can be switched to. Empty/undefined means the card is
  // not size-switchable.
  switchableSizes?: WidgetSizeIconVariant[];
  // When true, the card's size is locked to its current size and cannot be
  // switched (`switchableSizes` is ignored). Used for cards whose manifest
  // declares no supported sizes but are already placed.
  lockSizeToCurrent?: boolean;
  // Hints used by the Add Widget flow (install-time picker, not the resize
  // menu). Optional — only relevant for cards launched via that flow.
  availableSizes?: WidgetSizeKey[];
  defaultSize?: WidgetSizeKey;
};

// Opaque per-card content. `kind` selects the SDK handlers that render/add it;
// the dashboard domain stores and returns the rest verbatim, except a stored folder
// card's `items`, which `mainFromStored` lifts into the favourites.
export type DashboardCardPayload = { kind: string; [key: string]: unknown };

// A placed card on the dashboard grid. Same grid fields as the legacy
// `ExtendedLayoutItem` so layout math stays payload-agnostic.
export type DashboardCard = {
  i: string;
  x: number;
  y: number;
  w: number;
  h: number;
  minH?: number;
  maxH?: number;
  resizeHandles?: ResizeHandleAxis[];
  isDraggable?: boolean;
  isResizable?: boolean;
  static?: boolean;
  payload: DashboardCardPayload;
};

// The main row as the repository reads it: the board's cards, or the pages of a row saved before the board, and the
// favourites once the row stores them.
export type StoredMainLayout = ({ cards: DashboardCard[] } | { legacyPages: DashboardCard[][] }) & { favorites?: string[] };

// The main row as the app reads it: the board and the favourites, an ordered list of ids beside it.
export type MainDashboard = { board: DashboardCard[]; favorites: string[] };
