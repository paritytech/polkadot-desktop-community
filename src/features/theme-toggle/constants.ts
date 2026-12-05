import { type ThemeName } from '@/domains/application';

// Each palette as its --ds-bg-action-secondary in light and dark, the colour iOS draws a theme's swatch in, taken from
// the primitives of src/shared/theme/designSystem.css (dark Tokyo, Lisbon and Malta through their ramp blocks). Copied
// as hex because the picker shows every palette while the app is in one; they MUST change with that file.
export const THEME_SWATCHES: Record<ThemeName, { light: string; dark: string }> = {
  berlin: { light: '#c9cad0', dark: '#404249' },
  tokyo: { light: '#fda4af', dark: '#9f1239' },
  lisbon: { light: '#fdba74', dark: '#9a3412' },
  malta: { light: '#6ee7b7', dark: '#065f46' },
};
