import { type DashboardCardLayoutRules } from '@/domains/application';

export const POCKET_WIDGET_KIND = 'native:pocket';

export const POCKET_WIDGET_GRID_ID = 'native:pocket:widget';

export const POCKET_WIDGET_LAYOUT_RULES: DashboardCardLayoutRules = {
  minH: 4,
  switchableSizes: ['medium', 'threeQuarters', 'large'],
};
