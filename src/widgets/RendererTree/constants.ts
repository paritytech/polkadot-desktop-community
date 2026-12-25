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

// The points one em of the tree stands for: a product authors in pt against a 16 pt body, and the tree draws every
// length as `em` of the font size its host sets.
export const BASE_FONT_SIZE_PX = 16;

type FontFamily = 'sans' | 'accent';

// The design system's families as the iOS host loads them: `sans` is Inter, `accent` Manrope
// (paritytech/polkadot-app-design-system-ios `PolkadotDefaultTypography`), from the same font files
// (`src/shared/theme/designSystemFonts.css`).
const FONT_FAMILY_CSS: Record<FontFamily, string> = {
  sans: 'Inter, sans-serif',
  accent: 'Manrope, sans-serif',
};

// Each family's own line height (hhea ascender plus descender, over the em), which is the line height SwiftUI gives a
// `Text` before the host adjusts it.
const NATURAL_LINE_HEIGHT: Record<FontFamily, number> = { sans: 1.21, accent: 1.366 };

type TypeScaleEntry = { family: FontFamily; size: number; lineHeight: number; weight: number; tracking: number };

// The type each product style draws in on the iOS host, in pt (host-rust-core `RendererNode+WidgetNode.swift`,
// `TrUAPIHostTypographyStyle.labelStyle`). The six headline and title styles take the design system's typescale
// (polkadot-app-design-system-ios `TypographyTypescale.swift`); the body styles take the host's own label styles
// (`ScaleWidget+WidgetNode.swift` `ScaleTypographyStyle.toLabelStyle`, then `PolkadotUI` `LabelStyle+extension.swift`),
// whose line heights differ from the typescale's.
export const TYPOGRAPHY_SCALE: Record<TypographyStyle, TypeScaleEntry> = {
  HeadlineLarge: { family: 'accent', size: 32, lineHeight: 40, weight: 700, tracking: -0.5 }, // .headlineLarge
  HeadlineMedium: { family: 'accent', size: 28, lineHeight: 36, weight: 700, tracking: 0 }, // .headlineMedium
  HeadlineSmall: { family: 'accent', size: 24, lineHeight: 32, weight: 700, tracking: 0 }, // .headlineSmall
  TitleExtraLarge: { family: 'accent', size: 20, lineHeight: 28, weight: 700, tracking: 0 }, // .titleExtraLarge
  TitleLarge: { family: 'accent', size: 18, lineHeight: 24, weight: 700, tracking: 0 }, // .titleLarge
  TitleMediumRegular: { family: 'accent', size: 16, lineHeight: 24, weight: 600, tracking: 0 }, // .titleMedium
  BodyLargeRegular: { family: 'sans', size: 16, lineHeight: 20, weight: 400, tracking: 0 }, // body16Regular
  BodyMediumRegular: { family: 'sans', size: 14, lineHeight: 20, weight: 400, tracking: 0 }, // body14Regular
  BodySmallRegular: { family: 'sans', size: 12, lineHeight: 18, weight: 400, tracking: 0 }, // caption12Regular
};

// The iOS host does not set a label style's line height: `Text.textStyle` keeps the font's own line height and offsets
// the baseline by a quarter of the difference (PolkadotUI `Text+Extension.swift`), so a line is that much taller, or for
// a style whose line height is below the font's own (such as `HeadlineLarge`) that much shorter. The shorter case is the same
// arithmetic, not checked on a phone.
function lineHeightOf({ family, size, lineHeight }: TypeScaleEntry): number {
  const natural = NATURAL_LINE_HEIGHT[family] * size;

  return (natural + (lineHeight - natural) / 4) / size;
}

function typographyStyle(entry: TypeScaleEntry): CSSProperties {
  const { family, size, weight, tracking } = entry;
  const style: CSSProperties = {
    fontFamily: FONT_FAMILY_CSS[family],
    fontSize: `${size / BASE_FONT_SIZE_PX}em`,
    lineHeight: String(lineHeightOf(entry)),
    fontWeight: weight,
  };
  if (tracking !== 0) style.letterSpacing = `${tracking / size}em`;

  return style;
}

// SwiftUI draws a `RoundedRectangle` with continuous corners, whose curve runs past the radius along each edge. Chromium's
// `superellipse(1.4)` at 1.25 times the radius matches it: fitted against the iOS Pocket card's 24 pt corner in a
// screenshot of the iOS host, it stays within 0.2 pt of it at every row.
export const CONTINUOUS_CORNER_SHAPE = 'superellipse(1.4)';
export const CONTINUOUS_CORNER_RADIUS_SCALE = 1.25;

// A text field's label takes the design system's `.paragraphSmall` on the iOS host (`NodeTextFieldView`), whose
// `typography` modifier sets its 16 pt line height as is.
export const TEXT_FIELD_LABEL_STYLE: CSSProperties = {
  fontFamily: FONT_FAMILY_CSS.sans,
  fontSize: `${12 / BASE_FONT_SIZE_PX}em`,
  lineHeight: String(16 / 12),
  fontWeight: 400,
};

// A button label is a plain `Text` on the iOS host (`NodeButtonView`), so it draws in the system font at the
// default 17 pt.
export const BUTTON_LABEL_STYLE: CSSProperties = {
  fontFamily: 'system-ui, -apple-system, sans-serif',
  fontSize: `${17 / BASE_FONT_SIZE_PX}em`,
  lineHeight: 'normal',
  fontWeight: 400,
};

export const TYPOGRAPHY_STYLE: Record<TypographyStyle, CSSProperties> = {
  HeadlineLarge: typographyStyle(TYPOGRAPHY_SCALE.HeadlineLarge),
  TitleMediumRegular: typographyStyle(TYPOGRAPHY_SCALE.TitleMediumRegular),
  BodyLargeRegular: typographyStyle(TYPOGRAPHY_SCALE.BodyLargeRegular),
  BodyMediumRegular: typographyStyle(TYPOGRAPHY_SCALE.BodyMediumRegular),
  BodySmallRegular: typographyStyle(TYPOGRAPHY_SCALE.BodySmallRegular),
  HeadlineMedium: typographyStyle(TYPOGRAPHY_SCALE.HeadlineMedium),
  HeadlineSmall: typographyStyle(TYPOGRAPHY_SCALE.HeadlineSmall),
  TitleExtraLarge: typographyStyle(TYPOGRAPHY_SCALE.TitleExtraLarge),
  TitleLarge: typographyStyle(TYPOGRAPHY_SCALE.TitleLarge),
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
