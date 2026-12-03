import {
  type Arrangement,
  type BlendingMode,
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

export const BASE_FONT_SIZE_PX = 16;

// The width the iOS host draws a Pocket card at on a 393 pt iPhone, less 16 pt each side.
export const REFERENCE_WIDTH_PX = 361;

type TypeScaleEntry = { size: number; lineHeight: number; weight: number; tracking: number };

// The design system's type scale the mobile hosts draw, in px, copied from `source/Typography/Polkadot App Default.json`
// of paritytech/polkadot-app-design-system at 72aebf530bc05f99346eaccc31306147e53bbf69. It is not the app's type steps,
// so a change to those never moves a product's face.
export const TYPOGRAPHY_SCALE: Record<TypographyStyle, TypeScaleEntry> = {
  HeadlineLarge: { size: 32, lineHeight: 40, weight: 700, tracking: -0.5 }, // Typescale.Headline Large
  TitleMediumRegular: { size: 16, lineHeight: 24, weight: 600, tracking: 0 }, // Typescale.Title Medium
  BodyLargeRegular: { size: 16, lineHeight: 24, weight: 400, tracking: 0 }, // Typescale.Body Large
  BodyMediumRegular: { size: 14, lineHeight: 20, weight: 400, tracking: 0 }, // Typescale.Body Medium
  BodySmallRegular: { size: 12, lineHeight: 16, weight: 400, tracking: 0 }, // Typescale.Body Small
};

function typographyStyle({ size, lineHeight, weight, tracking }: TypeScaleEntry): CSSProperties {
  const style: CSSProperties = {
    fontSize: `${size / BASE_FONT_SIZE_PX}em`,
    lineHeight: String(lineHeight / size),
    fontWeight: weight,
  };
  if (tracking !== 0) style.letterSpacing = `${tracking / size}em`;

  return style;
}

export const TYPOGRAPHY_STYLE: Record<TypographyStyle, CSSProperties> = {
  HeadlineLarge: typographyStyle(TYPOGRAPHY_SCALE.HeadlineLarge),
  TitleMediumRegular: typographyStyle(TYPOGRAPHY_SCALE.TitleMediumRegular),
  BodyLargeRegular: typographyStyle(TYPOGRAPHY_SCALE.BodyLargeRegular),
  BodyMediumRegular: typographyStyle(TYPOGRAPHY_SCALE.BodyMediumRegular),
  BodySmallRegular: typographyStyle(TYPOGRAPHY_SCALE.BodySmallRegular),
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
