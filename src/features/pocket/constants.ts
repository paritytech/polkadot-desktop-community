import { type DashboardCardLayoutRules, type WidgetSizeIconVariant } from '@/domains/application';
import { type RendererTheme } from '@/widgets/RendererTree';

export const POCKET_WIDGET_KIND = 'native:pocket';

export const POCKET_WIDGET_GRID_ID = 'native:pocket:widget';

export const POCKET_WIDGET_SIZES: WidgetSizeIconVariant[] = ['medium', 'threeQuarters', 'large'];

// 16 px at the iPhone card's 361 px width, the metric `RendererTree` scales a product's face from, so the card and the
// face drawn on it scale as one. Resolves against the nearest `@container`.
export const POCKET_CARD_FONT_SIZE = 'calc(100cqw * 16 / 361)';

// A card looks the same in every app theme: its faces, its ground and its messages draw in Berlin Night.
export const POCKET_CARD_THEME: RendererTheme = 'berlin-night';

export const POCKET_WIDGET_LAYOUT_RULES: DashboardCardLayoutRules = {
  minH: 4,
  switchableSizes: POCKET_WIDGET_SIZES,
};
