import {
  type Arrangement,
  type BlendingMode,
  type ButtonVariant,
  type ColorToken,
  type ContentAlignment,
  type HorizontalAlignment,
  type VerticalAlignment,
} from '@parity/truapi';
import { type CSSProperties } from 'react';

// v0.8 migrated the custom-renderer design tokens to the hierarchical design-system scale.
// The on-wire variant order is unchanged — these are TypeScript-level identifier renames, so
// each new token keeps the CSS variable its v0.7 predecessor mapped to.
export const COLOR_TOKEN_CSS: Record<ColorToken, string> = {
  FgPrimary: 'var(--fg-primary)',
  FgSecondary: 'var(--fg-secondary)',
  FgTertiary: 'var(--fg-tertiary)',
  BgSurfaceMain: 'var(--bg-surface-main)',
  BgSurfaceContainer: 'var(--bg-surface-container)',
  BgSurfaceNested: 'var(--chrome-surface-nested)',
  FgError: 'var(--fg-error)',
  FgSuccess: 'var(--fg-success)',
  FgWarning: 'var(--fg-warning)',
};

export const ARRANGEMENT_TO_JUSTIFY: Record<Arrangement, string> = {
  Start: 'flex-start',
  End: 'flex-end',
  Center: 'center',
  SpaceBetween: 'space-between',
  SpaceAround: 'space-around',
  SpaceEvenly: 'space-evenly',
};

export const ALIGN_TO_FLEX: Record<HorizontalAlignment | VerticalAlignment, string> = {
  Start: 'flex-start',
  End: 'flex-end',
  Center: 'center',
  Top: 'flex-start',
  Bottom: 'flex-end',
};

export const CONTENT_ALIGNMENT: Record<ContentAlignment, [alignItems: string, justifyItems: string]> = {
  TopStart: ['start', 'start'],
  TopCenter: ['start', 'center'],
  TopEnd: ['start', 'end'],
  CenterStart: ['center', 'start'],
  Center: ['center', 'center'],
  CenterEnd: ['center', 'end'],
  BottomStart: ['end', 'start'],
  BottomCenter: ['end', 'center'],
  BottomEnd: ['end', 'end'],
};

// The wire names the same set CSS does, so this is a spelling map and nothing more.
export const BLEND_MODE_CSS: Record<BlendingMode, NonNullable<CSSProperties['mixBlendMode']>> = {
  Normal: 'normal',
  Multiply: 'multiply',
  Screen: 'screen',
  Overlay: 'overlay',
  Darken: 'darken',
  Lighten: 'lighten',
  ColorDodge: 'color-dodge',
  ColorBurn: 'color-burn',
  HardLight: 'hard-light',
  SoftLight: 'soft-light',
  Difference: 'difference',
  Exclusion: 'exclusion',
  Hue: 'hue',
  Saturation: 'saturation',
  Color: 'color',
  Luminosity: 'luminosity',
};

export const BUTTON_VARIANT: Record<ButtonVariant, 'primary' | 'secondary' | 'ghost'> = {
  Primary: 'primary',
  Secondary: 'secondary',
  Text: 'ghost',
};
