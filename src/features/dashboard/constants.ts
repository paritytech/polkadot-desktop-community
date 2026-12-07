import { GRID_MARGIN } from '@/shared/components';
import { type WidgetSizeIconVariant, WIDGET_VARIANT_GRID_SIZE } from '@/domains/application';

import { type WidgetSize } from './types';

// Maps each widget-size variant to its grid dimensions (the canonical footprint
// owned by the domain) and i18n label. Consumed by the widget menu and the
// add-widget modal so the mapping has a single source.
export const WIDGET_SIZE_CONFIG: Record<WidgetSizeIconVariant, { size: WidgetSize; labelKey: string }> = {
  small: { size: WIDGET_VARIANT_GRID_SIZE.small, labelKey: 'feature.dashboard.widgetMenu.sizeSmall' },
  medium: { size: WIDGET_VARIANT_GRID_SIZE.medium, labelKey: 'feature.dashboard.widgetMenu.sizeMedium' },
  threeQuarters: {
    size: WIDGET_VARIANT_GRID_SIZE.threeQuarters,
    labelKey: 'feature.dashboard.widgetMenu.sizeThreeQuarters',
  },
  large: { size: WIDGET_VARIANT_GRID_SIZE.large, labelKey: 'feature.dashboard.widgetMenu.sizeLarge' },
};

// UI-specific constants
export const DEFAULT_ROW_HEIGHT = 100;
export const DEFAULT_MARGIN: [number, number] = [GRID_MARGIN, GRID_MARGIN];
