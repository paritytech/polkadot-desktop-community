import { type ThemeName } from '@/domains/application';

// Each palette as its --ds-bg-action-secondary in light and in dark mode, the colour iOS draws a theme's swatch in.
// The values are the primitives src/shared/theme/designSystem.css gives that token (dark Tokyo, Lisbon and Malta
// through their ramp blocks). The picker shows every palette while the app is in one, so they are copied as hex and
// MUST change with that file.
export const THEME_SWATCHES: Record<ThemeName, { light: string; dark: string }> = {
  berlin: { light: '#c9cad0', dark: '#404249' },
  tokyo: { light: '#fda4af', dark: '#9f1239' },
  lisbon: { light: '#fdba74', dark: '#9a3412' },
  malta: { light: '#6ee7b7', dark: '#065f46' },
};
