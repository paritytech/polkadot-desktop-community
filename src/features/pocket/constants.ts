import { type DashboardCardLayoutRules, type WidgetSizeIconVariant } from '@/domains/application';

export const POCKET_WIDGET_KIND = 'native:pocket';

export const POCKET_WIDGET_GRID_ID = 'native:pocket:widget';

export const POCKET_WIDGET_SIZES: WidgetSizeIconVariant[] = ['medium', 'threeQuarters', 'large'];

export const POCKET_WIDGET_LAYOUT_RULES: DashboardCardLayoutRules = {
  minH: 4,
  switchableSizes: POCKET_WIDGET_SIZES,
};
