/**
 * WanderSync 3-Tier Design System Tokens (Mobile / React Native)
 *
 * Mirrored 1:1 from `frontend/src/lib/designTokens.ts` and `frontend/src/app/globals.css`:
 * - Tier 1 (`primitives`): Botanical sage, warm linen/stone, pine charcoal, clay, spacing, radii, shadows, typography.
 * - Tier 2 (`semantic` / `colors`): Role-based surfaces, text, accents, borders, focus rings, status & category pairs
 *   with guaranteed WCAG 2.1 AA contrast (>= 4.5:1 normal text, >= 3.0:1 large text & UI controls).
 * - Tier 3: Consumed by shared primitives in `mobile/src/components/ui/`.
 */

export const primitives = {
  sage: {
    50: '#EFF5F3',
    100: '#DCEBE6',
    200: '#C2DCD4',
    300: '#97B3AE', // Signature WanderSync pastel sage (decorative / non-text primitive)
    400: '#6F9690',
    500: '#4D7972',
    600: '#3B6861',
    700: '#2F5D56',
    800: '#244A44',
    900: '#1B3935',
    950: '#112623',
  },
  linen: {
    0: '#FFFFFF',
    50: '#F8F7F4',
    100: '#F0EEEA', // Signature WanderSync warm alabaster canvas
    200: '#E7E3DC',
    300: '#CFC7BC',
    400: '#ADA498',
    500: '#857D73',
    600: '#665E55',
  },
  pine: {
    500: '#516560',
    700: '#384B47',
    900: '#1E2B28',
  },
  clay: {
    50: '#FAF0EC',
    100: '#F3E1DA',
    200: '#E6C6BA',
    300: '#D49E8D',
    700: '#7A3B2E',
    800: '#5C2E23',
  },
  status: {
    emerald50: '#DEF0E6',
    emerald500: '#528C6F',
    emerald700: '#1F6A47',
    emerald900: '#1B5138',
    ochre50: '#F9EBC8',
    ochre500: '#946A17',
    ochre700: '#8F5E0A',
    ochre900: '#694509',
    crimson50: '#FBE4E0',
    crimson500: '#B84C40',
    crimson700: '#B42318',
    crimson900: '#8F261B',
    ocean50: '#E0ECF8',
    ocean500: '#4B79AC',
    ocean700: '#1E56A0',
    ocean900: '#1D4B7A',
  },
  category: {
    attractionSoftBg: '#EDE7FA',
    attractionSoftFg: '#432889',
    attractionSoftBorder: '#8B72CE',
    attractionSolid: '#5B3FA8',
    foodSoftBg: '#FCE9DC',
    foodSoftFg: '#7C340B',
    foodSoftBorder: '#C97A4B',
    foodSolid: '#9E4714',
    hotelSoftBg: '#E0ECF8',
    hotelSoftFg: '#1D4B7A',
    hotelSoftBorder: '#5B8EC2',
    hotelSolid: '#1E56A0',
    shoppingSoftBg: '#F9E3EE',
    shoppingSoftFg: '#7D1E4D',
    shoppingSoftBorder: '#C46894',
    shoppingSolid: '#9D2B63',
    transportSoftBg: '#DCEBE6',
    transportSoftFg: '#1B3935',
    transportSoftBorder: '#577E77',
    transportSolid: '#1F6357',
    otherSoftBg: '#E7E3DC',
    otherSoftFg: '#384B47',
    otherSoftBorder: '#857D73',
    otherSolid: '#4B5563',
  },
} as const;

export const semantic = {
  // Surfaces
  canvas: primitives.linen[100],
  surface: primitives.linen[0],
  surfaceSubtle: primitives.linen[200],
  surfaceMuted: '#DDD7CE',
  inputBg: primitives.linen[50],

  // Typography
  textPrimary: primitives.pine[900],
  textSecondary: primitives.pine[700],
  textMuted: primitives.pine[500],

  // Botanical sage primary & soft accents
  accentPrimary: primitives.sage[700],
  accentPrimaryHover: primitives.sage[800],
  accentPrimaryFg: primitives.linen[0],
  accentText: '#28524C',
  accentSoft: primitives.sage[100],
  accentSoftHover: '#C8DFD8',
  accentSoftFg: primitives.sage[900],
  accentSoftBorder: '#577E77',

  // Warm terracotta-sand secondary accent
  warmSoft: primitives.clay[100],
  warmSoftHover: '#E8CEC4',
  warmSoftFg: primitives.clay[800],
  warmSoftBorder: '#A66F60',

  // Borders & focus
  border: primitives.linen[500],
  borderSubtle: primitives.linen[300],
  borderStrong: primitives.linen[600],
  focusRing: primitives.sage[700],

  // Disabled controls
  disabledBg: '#DDD8D0',
  disabledFg: '#5A6865',
  disabledBorder: '#B8B1A7',

  // Semantic status pairs
  status: {
    success: {
      bg: primitives.status.emerald50,
      fg: primitives.status.emerald900,
      border: primitives.status.emerald500,
      solid: primitives.status.emerald700,
      solidFg: primitives.linen[0],
    },
    warning: {
      bg: primitives.status.ochre50,
      fg: primitives.status.ochre900,
      border: primitives.status.ochre500,
      solid: primitives.status.ochre700,
      solidFg: primitives.linen[0],
    },
    danger: {
      bg: primitives.status.crimson50,
      fg: primitives.status.crimson900,
      border: primitives.status.crimson500,
      solid: primitives.status.crimson700,
      solidFg: primitives.linen[0],
    },
    info: {
      bg: primitives.status.ocean50,
      fg: primitives.status.ocean900,
      border: primitives.status.ocean500,
      solid: primitives.status.ocean700,
      solidFg: primitives.linen[0],
    },
  },

  // Activity & map category pairs
  category: {
    Attraction: {
      softBg: primitives.category.attractionSoftBg,
      softFg: primitives.category.attractionSoftFg,
      softBorder: primitives.category.attractionSoftBorder,
      solid: primitives.category.attractionSolid,
      solidFg: primitives.linen[0],
    },
    Food: {
      softBg: primitives.category.foodSoftBg,
      softFg: primitives.category.foodSoftFg,
      softBorder: primitives.category.foodSoftBorder,
      solid: primitives.category.foodSolid,
      solidFg: primitives.linen[0],
    },
    Hotel: {
      softBg: primitives.category.hotelSoftBg,
      softFg: primitives.category.hotelSoftFg,
      softBorder: primitives.category.hotelSoftBorder,
      solid: primitives.category.hotelSolid,
      solidFg: primitives.linen[0],
    },
    Shopping: {
      softBg: primitives.category.shoppingSoftBg,
      softFg: primitives.category.shoppingSoftFg,
      softBorder: primitives.category.shoppingSoftBorder,
      solid: primitives.category.shoppingSolid,
      solidFg: primitives.linen[0],
    },
    Transport: {
      softBg: primitives.category.transportSoftBg,
      softFg: primitives.category.transportSoftFg,
      softBorder: primitives.category.transportSoftBorder,
      solid: primitives.category.transportSolid,
      solidFg: primitives.linen[0],
    },
    Other: {
      softBg: primitives.category.otherSoftBg,
      softFg: primitives.category.otherSoftFg,
      softBorder: primitives.category.otherSoftBorder,
      solid: primitives.category.otherSolid,
      solidFg: primitives.linen[0],
    },
  },
} as const;

export const colors = {
  // Canonical Tier 2 semantic keys
  ...semantic,

  // Legacy surface/text/accent aliases (mapped to accessible semantic equivalents)
  background: semantic.canvas,
  backgroundSecondary: semantic.surface,
  surfaceHover: semantic.accentSoft,
  borderLight: semantic.borderSubtle,
  accent: semantic.accentPrimary,
  accentHover: semantic.accentPrimaryHover,
  accentDim: semantic.accentSoft,
  ocean: semantic.accentPrimary,
  danger: semantic.status.danger.fg,
  dangerSolid: semantic.status.danger.solid,
  success: semantic.status.success.solid,
  onAccent: semantic.accentPrimaryFg,

  // Primitive ramps
  sage: primitives.sage,
  linen: primitives.linen,
  pine: primitives.pine,
  clay: primitives.clay,

  // Backwards-compatible sand/ink scales mapped to accessible semantic steps
  sand: {
    50: primitives.sage[50],
    100: primitives.sage[100],
    200: primitives.sage[200],
    300: semantic.accentText,
    400: semantic.accentPrimary,
    500: semantic.accentPrimary,
    600: primitives.sage[600],
    700: primitives.sage[800],
    800: primitives.sage[900],
    900: primitives.sage[950],
  },

  ink: {
    50: primitives.sage[950],
    100: semantic.textPrimary,
    200: semantic.textSecondary,
    300: semantic.textMuted,
    400: '#667A75',
    500: '#859692',
    600: '#B4C2BE',
    700: semantic.borderSubtle,
    800: semantic.surfaceSubtle,
    850: semantic.canvas,
    900: semantic.inputBg,
    950: semantic.surface,
  },
} as const;

/** Spacing aligned to common Tailwind steps used on web (4 / 8 / 12 / 16 / 20 / 24 / 32 / 40). */
export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  '2xl': 24,
  '3xl': 32,
  '4xl': 40,
  xxl: 32,
} as const;

/**
 * Radii: web uses rounded-xl (12) for buttons/inputs and rounded-2xl (16) for cards.
 */
export const radii = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  full: 9999,
} as const;

/** Low-elevation pine-tinted shadows matching web `--shadow-*`. */
export const shadows = {
  xs: {
    shadowColor: '#1E2B28',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 2,
    elevation: 1,
  },
  sm: {
    shadowColor: '#1E2B28',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 2,
  },
  md: {
    shadowColor: '#1E2B28',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.12,
    shadowRadius: 14,
    elevation: 4,
  },
} as const;

/** Font family keys registered via expo-font in theme/fonts.ts */
export const fontFamilies = {
  displayMedium: 'ClashDisplay-Medium',
  displaySemibold: 'ClashDisplay-Semibold',
  displayBold: 'ClashDisplay-Bold',
  body: 'Satoshi-Regular',
  bodyMedium: 'Satoshi-Medium',
  bodyBold: 'Satoshi-Bold',
} as const;

export const typography = {
  brand: {
    fontFamily: fontFamilies.displaySemibold,
    fontSize: 24,
    lineHeight: 30,
    letterSpacing: -0.4,
  },
  title: {
    fontFamily: fontFamilies.displaySemibold,
    fontSize: 30,
    lineHeight: 36,
    letterSpacing: -0.5,
  },
  heading: {
    fontFamily: fontFamilies.displaySemibold,
    fontSize: 24,
    lineHeight: 30,
    letterSpacing: -0.3,
  },
  subheading: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 20,
    lineHeight: 26,
  },
  body: {
    fontFamily: fontFamilies.body,
    fontSize: 16,
    lineHeight: 22,
  },
  bodySmall: {
    fontFamily: fontFamilies.body,
    fontSize: 14,
    lineHeight: 20,
  },
  caption: {
    fontFamily: fontFamilies.body,
    fontSize: 14,
    lineHeight: 20,
  },
  label: {
    fontFamily: fontFamilies.bodyMedium,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.8,
    textTransform: 'uppercase' as const,
  },
  button: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 14,
    lineHeight: 18,
  },
  muted: {
    fontFamily: fontFamilies.body,
    fontSize: 14,
    lineHeight: 20,
  },
  eyebrow: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 11,
    lineHeight: 15,
    letterSpacing: 0.8,
    textTransform: 'uppercase' as const,
  },
} as const;

export function hexToRgb(hex: string): [number, number, number] {
  const cleaned = hex.trim().replace(/^#/, '');
  if (!/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    throw new Error(`Expected 6-digit hex color, received "${hex}"`);
  }
  return [
    parseInt(cleaned.slice(0, 2), 16),
    parseInt(cleaned.slice(2, 4), 16),
    parseInt(cleaned.slice(4, 6), 16),
  ];
}

function channelToLinear(channel: number): number {
  const srgb = channel / 255;
  return srgb <= 0.04045 ? srgb / 12.92 : Math.pow((srgb + 0.055) / 1.055, 2.4);
}

/** WCAG 2.1 relative luminance for a 6-digit sRGB hex color. */
export function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex);
  return 0.2126 * channelToLinear(r) + 0.7152 * channelToLinear(g) + 0.0722 * channelToLinear(b);
}

/** WCAG 2.1 contrast ratio in [1, 21]. */
export function contrastRatio(foregroundHex: string, backgroundHex: string): number {
  const l1 = relativeLuminance(foregroundHex);
  const l2 = relativeLuminance(backgroundHex);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

export interface SemanticContrastPair {
  name: string;
  fg: string;
  bg: string;
  minRatio: 4.5 | 3.0;
  kind: 'normal-text' | 'large-text-or-ui';
}

export const SEMANTIC_CONTRAST_PAIRS: readonly SemanticContrastPair[] = [
  { name: 'textPrimary on canvas', fg: semantic.textPrimary, bg: semantic.canvas, minRatio: 4.5, kind: 'normal-text' },
  { name: 'textPrimary on surface', fg: semantic.textPrimary, bg: semantic.surface, minRatio: 4.5, kind: 'normal-text' },
  { name: 'textPrimary on surfaceSubtle', fg: semantic.textPrimary, bg: semantic.surfaceSubtle, minRatio: 4.5, kind: 'normal-text' },
  { name: 'textPrimary on inputBg', fg: semantic.textPrimary, bg: semantic.inputBg, minRatio: 4.5, kind: 'normal-text' },
  { name: 'textSecondary on canvas', fg: semantic.textSecondary, bg: semantic.canvas, minRatio: 4.5, kind: 'normal-text' },
  { name: 'textSecondary on surface', fg: semantic.textSecondary, bg: semantic.surface, minRatio: 4.5, kind: 'normal-text' },
  { name: 'textSecondary on surfaceSubtle', fg: semantic.textSecondary, bg: semantic.surfaceSubtle, minRatio: 4.5, kind: 'normal-text' },
  { name: 'textMuted on canvas', fg: semantic.textMuted, bg: semantic.canvas, minRatio: 4.5, kind: 'normal-text' },
  { name: 'textMuted on surface', fg: semantic.textMuted, bg: semantic.surface, minRatio: 4.5, kind: 'normal-text' },
  { name: 'textMuted on surfaceSubtle', fg: semantic.textMuted, bg: semantic.surfaceSubtle, minRatio: 4.5, kind: 'normal-text' },
  { name: 'textMuted placeholder on inputBg', fg: semantic.textMuted, bg: semantic.inputBg, minRatio: 4.5, kind: 'normal-text' },

  { name: 'accentPrimaryFg on accentPrimary', fg: semantic.accentPrimaryFg, bg: semantic.accentPrimary, minRatio: 4.5, kind: 'normal-text' },
  { name: 'accentPrimaryFg on accentPrimaryHover', fg: semantic.accentPrimaryFg, bg: semantic.accentPrimaryHover, minRatio: 4.5, kind: 'normal-text' },
  { name: 'accentText on canvas', fg: semantic.accentText, bg: semantic.canvas, minRatio: 4.5, kind: 'normal-text' },
  { name: 'accentText on surface', fg: semantic.accentText, bg: semantic.surface, minRatio: 4.5, kind: 'normal-text' },
  { name: 'accentText on surfaceSubtle', fg: semantic.accentText, bg: semantic.surfaceSubtle, minRatio: 4.5, kind: 'normal-text' },
  { name: 'accentSoftFg on accentSoft', fg: semantic.accentSoftFg, bg: semantic.accentSoft, minRatio: 4.5, kind: 'normal-text' },
  { name: 'accentSoftFg on accentSoftHover', fg: semantic.accentSoftFg, bg: semantic.accentSoftHover, minRatio: 4.5, kind: 'normal-text' },
  { name: 'warmSoftFg on warmSoft', fg: semantic.warmSoftFg, bg: semantic.warmSoft, minRatio: 4.5, kind: 'normal-text' },
  { name: 'warmSoftFg on warmSoftHover', fg: semantic.warmSoftFg, bg: semantic.warmSoftHover, minRatio: 4.5, kind: 'normal-text' },

  { name: 'border on canvas', fg: semantic.border, bg: semantic.canvas, minRatio: 3.0, kind: 'large-text-or-ui' },
  { name: 'border on surface', fg: semantic.border, bg: semantic.surface, minRatio: 3.0, kind: 'large-text-or-ui' },
  { name: 'border on surfaceSubtle', fg: semantic.border, bg: semantic.surfaceSubtle, minRatio: 3.0, kind: 'large-text-or-ui' },
  { name: 'border on inputBg', fg: semantic.border, bg: semantic.inputBg, minRatio: 3.0, kind: 'large-text-or-ui' },
  { name: 'accentSoftBorder on accentSoft', fg: semantic.accentSoftBorder, bg: semantic.accentSoft, minRatio: 3.0, kind: 'large-text-or-ui' },
  { name: 'focusRing on canvas', fg: semantic.focusRing, bg: semantic.canvas, minRatio: 3.0, kind: 'large-text-or-ui' },
  { name: 'focusRing on surface', fg: semantic.focusRing, bg: semantic.surface, minRatio: 3.0, kind: 'large-text-or-ui' },

  { name: 'status.success fg on bg', fg: semantic.status.success.fg, bg: semantic.status.success.bg, minRatio: 4.5, kind: 'normal-text' },
  { name: 'status.success solidFg on solid', fg: semantic.status.success.solidFg, bg: semantic.status.success.solid, minRatio: 4.5, kind: 'normal-text' },
  { name: 'status.success border on bg', fg: semantic.status.success.border, bg: semantic.status.success.bg, minRatio: 3.0, kind: 'large-text-or-ui' },
  { name: 'status.warning fg on bg', fg: semantic.status.warning.fg, bg: semantic.status.warning.bg, minRatio: 4.5, kind: 'normal-text' },
  { name: 'status.warning solidFg on solid', fg: semantic.status.warning.solidFg, bg: semantic.status.warning.solid, minRatio: 4.5, kind: 'normal-text' },
  { name: 'status.warning border on bg', fg: semantic.status.warning.border, bg: semantic.status.warning.bg, minRatio: 3.0, kind: 'large-text-or-ui' },
  { name: 'status.danger fg on bg', fg: semantic.status.danger.fg, bg: semantic.status.danger.bg, minRatio: 4.5, kind: 'normal-text' },
  { name: 'status.danger solidFg on solid', fg: semantic.status.danger.solidFg, bg: semantic.status.danger.solid, minRatio: 4.5, kind: 'normal-text' },
  { name: 'status.danger solid on surface', fg: semantic.status.danger.solid, bg: semantic.surface, minRatio: 4.5, kind: 'normal-text' },
  { name: 'status.danger solid on canvas', fg: semantic.status.danger.solid, bg: semantic.canvas, minRatio: 4.5, kind: 'normal-text' },
  { name: 'status.danger border on bg', fg: semantic.status.danger.border, bg: semantic.status.danger.bg, minRatio: 3.0, kind: 'large-text-or-ui' },
  { name: 'status.info fg on bg', fg: semantic.status.info.fg, bg: semantic.status.info.bg, minRatio: 4.5, kind: 'normal-text' },
  { name: 'status.info solidFg on solid', fg: semantic.status.info.solidFg, bg: semantic.status.info.solid, minRatio: 4.5, kind: 'normal-text' },
  { name: 'status.info border on bg', fg: semantic.status.info.border, bg: semantic.status.info.bg, minRatio: 3.0, kind: 'large-text-or-ui' },

  { name: 'category.Attraction soft', fg: semantic.category.Attraction.softFg, bg: semantic.category.Attraction.softBg, minRatio: 4.5, kind: 'normal-text' },
  { name: 'category.Attraction solid', fg: semantic.category.Attraction.solidFg, bg: semantic.category.Attraction.solid, minRatio: 4.5, kind: 'normal-text' },
  { name: 'category.Food soft', fg: semantic.category.Food.softFg, bg: semantic.category.Food.softBg, minRatio: 4.5, kind: 'normal-text' },
  { name: 'category.Food solid', fg: semantic.category.Food.solidFg, bg: semantic.category.Food.solid, minRatio: 4.5, kind: 'normal-text' },
  { name: 'category.Hotel soft', fg: semantic.category.Hotel.softFg, bg: semantic.category.Hotel.softBg, minRatio: 4.5, kind: 'normal-text' },
  { name: 'category.Hotel solid', fg: semantic.category.Hotel.solidFg, bg: semantic.category.Hotel.solid, minRatio: 4.5, kind: 'normal-text' },
  { name: 'category.Shopping soft', fg: semantic.category.Shopping.softFg, bg: semantic.category.Shopping.softBg, minRatio: 4.5, kind: 'normal-text' },
  { name: 'category.Shopping solid', fg: semantic.category.Shopping.solidFg, bg: semantic.category.Shopping.solid, minRatio: 4.5, kind: 'normal-text' },
  { name: 'category.Transport soft', fg: semantic.category.Transport.softFg, bg: semantic.category.Transport.softBg, minRatio: 4.5, kind: 'normal-text' },
  { name: 'category.Transport solid', fg: semantic.category.Transport.solidFg, bg: semantic.category.Transport.solid, minRatio: 4.5, kind: 'normal-text' },
  { name: 'category.Other soft', fg: semantic.category.Other.softFg, bg: semantic.category.Other.softBg, minRatio: 4.5, kind: 'normal-text' },
  { name: 'category.Other solid', fg: semantic.category.Other.solidFg, bg: semantic.category.Other.solid, minRatio: 4.5, kind: 'normal-text' },
] as const;

export const theme = {
  primitives,
  semantic,
  colors,
  spacing,
  radii,
  shadows,
  fontFamilies,
  typography,
} as const;

export type Theme = typeof theme;
