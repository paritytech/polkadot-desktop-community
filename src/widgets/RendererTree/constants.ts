import {
  type Arrangement,
  type BlendingMode,
  type ButtonVariant,
  type ColorToken,
  type ContentAlignment,
  type HorizontalAlignment,
  type TypographyStyle,
  type VerticalAlignment,
} from '@parity/truapi';
import { type CSSProperties } from 'react';

// A product's colour takes the design-system token of the same name, as iOS's `WidgetDesignTokenResolver` pairs them.
export const COLOR_TOKEN_CSS: Record<ColorToken, string> = {
  FgPrimary: 'var(--ds-fg-primary)',
  FgSecondary: 'var(--ds-fg-secondary)',
  FgTertiary: 'var(--ds-fg-tertiary)',
  BgSurfaceMain: 'var(--ds-bg-surface-main)',
  BgSurfaceContainer: 'var(--ds-bg-surface-container)',
  BgSurfaceNested: 'var(--ds-bg-surface-nested)',
  FgError: 'var(--ds-fg-error)',
  FgSuccess: 'var(--ds-fg-success)',
  FgWarning: 'var(--ds-fg-warning)',
};

// The design system's type scale the mobile hosts draw, copied from `source/Typography/Polkadot App Default.json` of
// paritytech/polkadot-app-design-system at 72aebf530bc05f99346eaccc31306147e53bbf69. It is not the app's type steps, so a
// change to those never moves a product's face.
export const TYPOGRAPHY_STYLE: Record<TypographyStyle, CSSProperties> = {
  HeadlineLarge: { fontSize: '32px', lineHeight: '40px', fontWeight: 700, letterSpacing: '-0.5px' }, // Typescale.Headline Large
  TitleMediumRegular: { fontSize: '16px', lineHeight: '24px', fontWeight: 600 }, // Typescale.Title Medium
  BodyLargeRegular: { fontSize: '16px', lineHeight: '24px', fontWeight: 400 }, // Typescale.Body Large
  BodyMediumRegular: { fontSize: '14px', lineHeight: '20px', fontWeight: 400 }, // Typescale.Body Medium
  BodySmallRegular: { fontSize: '12px', lineHeight: '16px', fontWeight: 400 }, // Typescale.Body Small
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
