/**
 * WanderSync 3-Tier Design System Tokens (Mobile / React Native)
 *
 * Mirrored 1:1 from `frontend/src/lib/designTokens.ts` and `frontend/src/app/globals.css`:
 * - Tier 1 (`primitives`): Botanical sage, warm linen/stone, pine charcoal, night forest, clay, spacing, radii, shadows, typography.
 * - Tier 2 (`lightSemantic`, `darkSemantic`, `buildColors`): Role-based surfaces, text, accents, borders, focus rings, status & category pairs
 *   with guaranteed WCAG 2.1 AA contrast (>= 4.5:1 normal text, >= 3.0:1 large text & UI controls) across Light & Dark modes.
 * - Tier 3: Consumed dynamically via `ThemeProvider` / `useTheme()` by shared primitives in `mobile/src/components/ui/`.
 */

export type ThemeMode = 'system' | 'light' | 'dark';
export type ColorScheme = 'light' | 'dark';

export const MOBILE_THEME_STORAGE_KEY = 'wandersync:theme-preference';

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
  night: {
    950: '#111A18',
    900: '#141F1C',
    850: '#182421',
    800: '#21312D',
    750: '#2A3D38',
    700: '#2B3E39',
    500: '#6F8580',
    400: '#8DA39D',
    300: '#98ABA5',
    200: '#C8D4D0',
    100: '#F2EFE9',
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
    foodSoftBorder: '#BE6E3E',
    foodSolid: '#9E4714',
    hotelSoftBg: '#E0ECF8',
    hotelSoftFg: '#1D4B7A',
    hotelSoftBorder: '#4D82B8',
    hotelSolid: '#1E56A0',
    shoppingSoftBg: '#F9E3EE',
    shoppingSoftFg: '#7D1E4D',
    shoppingSoftBorder: '#BA5C89',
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

export interface StatusToneTokens {
  bg: string;
  fg: string;
  border: string;
  solid: string;
  solidFg: string;
}

export interface DangerStatusTokens extends StatusToneTokens {
  bgHover: string;
}

export interface CategoryToneTokens {
  softBg: string;
  softFg: string;
  softBorder: string;
  solid: string;
  solidFg: string;
}

export interface SemanticTokens {
  canvas: string;
  surface: string;
  surfaceSubtle: string;
  surfaceMuted: string;
  inputBg: string;
  scrim: string;

  textPrimary: string;
  textSecondary: string;
  textMuted: string;

  accentPrimary: string;
  accentPrimaryHover: string;
  accentPrimaryFg: string;
  accentText: string;
  accentSoft: string;
  accentSoftHover: string;
  accentSoftFg: string;
  accentSoftBorder: string;

  warmSoft: string;
  warmSoftHover: string;
  warmSoftFg: string;
  warmSoftBorder: string;

  border: string;
  borderSubtle: string;
  borderStrong: string;
  focusRing: string;

  disabledBg: string;
  disabledFg: string;
  disabledBorder: string;

  status: {
    success: StatusToneTokens;
    warning: StatusToneTokens;
    danger: DangerStatusTokens;
    info: StatusToneTokens;
  };

  category: {
    Attraction: CategoryToneTokens;
    Food: CategoryToneTokens;
    Hotel: CategoryToneTokens;
    Shopping: CategoryToneTokens;
    Transport: CategoryToneTokens;
    Other: CategoryToneTokens;
  };
}

export const lightSemantic: SemanticTokens = {
  // Surfaces
  canvas: primitives.linen[100],
  surface: primitives.linen[0],
  surfaceSubtle: primitives.linen[200],
  surfaceMuted: '#DDD7CE',
  inputBg: primitives.linen[50],
  scrim: 'rgba(23, 35, 32, 0.55)',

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
      bgHover: '#F5CFC8',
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
};

export const darkSemantic: SemanticTokens = {
  // Deep botanical pine / slate-forest surfaces
  canvas: primitives.night[950],
  surface: primitives.night[850],
  surfaceSubtle: primitives.night[800],
  surfaceMuted: primitives.night[750],
  inputBg: primitives.night[900],
  scrim: 'rgba(6, 11, 10, 0.72)',

  // Warm-ivory & mist-sage typography
  textPrimary: primitives.night[100],
  textSecondary: primitives.night[200],
  textMuted: primitives.night[300],

  // Luminous botanical sage primary & deep-sage soft accents
  accentPrimary: '#78B3A8',
  accentPrimaryHover: '#8FC3B9',
  accentPrimaryFg: '#0E221F',
  accentText: '#8AC4B9',
  accentSoft: '#1D3833',
  accentSoftHover: '#254640',
  accentSoftFg: '#CFEAE3',
  accentSoftBorder: '#68A59A',

  // Warm roasted terracotta-clay secondary accent
  warmSoft: '#3A241E',
  warmSoftHover: '#492E27',
  warmSoftFg: '#F7DDD4',
  warmSoftBorder: '#BA7D6C',

  // Contrast-safe borders & focus ring
  border: primitives.night[500],
  borderSubtle: primitives.night[700],
  borderStrong: primitives.night[400],
  focusRing: '#78B3A8',

  // Disabled controls
  disabledBg: '#22302D',
  disabledFg: '#829691',
  disabledBorder: '#3A4E49',

  // Semantic status pairs
  status: {
    success: {
      bg: '#153125',
      fg: '#BDEFD4',
      border: '#559E7B',
      solid: '#1F6A47',
      solidFg: '#FFFFFF',
    },
    warning: {
      bg: '#362810',
      fg: '#FBE0A6',
      border: '#B0842B',
      solid: '#8F5E0A',
      solidFg: '#FFFFFF',
    },
    danger: {
      bg: '#3B1D1B',
      bgHover: '#4D2421',
      fg: '#FCCAC3',
      border: '#C8645A',
      solid: '#B42318',
      solidFg: '#FFFFFF',
    },
    info: {
      bg: '#162C42',
      fg: '#C4E0FA',
      border: '#588FC6',
      solid: '#1E56A0',
      solidFg: '#FFFFFF',
    },
  },

  // Activity & map category pairs
  category: {
    Attraction: {
      softBg: '#282042',
      softFg: '#DDD2FC',
      softBorder: '#8D76D1',
      solid: '#5B3FA8',
      solidFg: '#FFFFFF',
    },
    Food: {
      softBg: '#3B2214',
      softFg: '#FAD4BC',
      softBorder: '#C47B4E',
      solid: '#9E4714',
      solidFg: '#FFFFFF',
    },
    Hotel: {
      softBg: '#162C42',
      softFg: '#C4E0FA',
      softBorder: '#588FC6',
      solid: '#1E56A0',
      solidFg: '#FFFFFF',
    },
    Shopping: {
      softBg: '#3B1A2C',
      softFg: '#FAD0E4',
      softBorder: '#C26893',
      solid: '#9D2B63',
      solidFg: '#FFFFFF',
    },
    Transport: {
      softBg: '#1D3833',
      softFg: '#CFEAE3',
      softBorder: '#68A59A',
      solid: '#1F6357',
      solidFg: '#FFFFFF',
    },
    Other: {
      softBg: '#24322F',
      softFg: '#D5DFDC',
      softBorder: '#788C87',
      solid: '#4B5563',
      solidFg: '#FFFFFF',
    },
  },
};

export const semantic = lightSemantic;

export const semanticThemes: Record<ColorScheme, SemanticTokens> = {
  light: lightSemantic,
  dark: darkSemantic,
};

export function buildColors(scheme: ColorScheme) {
  const s = semanticThemes[scheme];
  const isDark = scheme === 'dark';

  return {
    // Canonical Tier 2 semantic keys
    ...s,

    // Legacy surface/text/accent aliases (mapped to accessible semantic equivalents in both modes)
    background: s.canvas,
    backgroundSecondary: s.surface,
    surfaceHover: s.accentSoft,
    borderLight: s.borderSubtle,
    accent: s.accentPrimary,
    accentHover: s.accentPrimaryHover,
    accentDim: s.accentSoft,
    ocean: s.accentPrimary,
    danger: s.status.danger.fg,
    dangerSolid: s.status.danger.solid,
    success: s.status.success.solid,
    onAccent: s.accentPrimaryFg,

    // Primitive ramps
    sage: primitives.sage,
    linen: primitives.linen,
    pine: primitives.pine,
    night: primitives.night,
    clay: primitives.clay,

    // Backwards-compatible sand/ink scales mapped to accessible semantic steps per scheme
    sand: {
      50: isDark ? s.surfaceSubtle : primitives.sage[50],
      100: s.accentSoft,
      200: s.accentSoftHover,
      300: s.accentText,
      400: s.accentPrimary,
      500: s.accentPrimary,
      600: isDark ? s.accentText : primitives.sage[600],
      700: isDark ? s.accentText : primitives.sage[800],
      800: isDark ? s.accentSoftFg : primitives.sage[900],
      900: isDark ? s.accentSoftFg : primitives.sage[950],
    },

    ink: {
      50: isDark ? s.textPrimary : primitives.sage[950],
      100: s.textPrimary,
      200: s.textSecondary,
      300: s.textMuted,
      400: isDark ? '#7E938E' : '#667A75',
      500: isDark ? '#657A75' : '#859692',
      600: isDark ? '#465B56' : '#B4C2BE',
      700: s.borderSubtle,
      800: s.surfaceSubtle,
      850: s.canvas,
      900: s.inputBg,
      950: s.surface,
    },
  };
}

export type ThemeColors = ReturnType<typeof buildColors>;

export const colors: ThemeColors = buildColors('light');
export const darkColors: ThemeColors = buildColors('dark');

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
export function buildShadows(scheme: ColorScheme) {
  const isDark = scheme === 'dark';
  const shadowColor = isDark ? '#050A09' : '#1E2B28';
  return {
    xs: {
      shadowColor,
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: isDark ? 0.28 : 0.06,
      shadowRadius: 2,
      elevation: 1,
    },
    sm: {
      shadowColor,
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: isDark ? 0.36 : 0.08,
      shadowRadius: 6,
      elevation: 2,
    },
    md: {
      shadowColor,
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: isDark ? 0.45 : 0.12,
      shadowRadius: 14,
      elevation: 4,
    },
  } as const;
}

export type ThemeShadows = ReturnType<typeof buildShadows>;

export const shadows: ThemeShadows = buildShadows('light');
export const darkShadows: ThemeShadows = buildShadows('dark');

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
  scheme: ColorScheme;
  name: string;
  fg: string;
  bg: string;
  minRatio: 4.5 | 3.0;
  kind: 'normal-text' | 'large-text-or-ui';
}

export function buildSemanticContrastPairs(
  tokens: SemanticTokens,
  scheme: ColorScheme
): readonly SemanticContrastPair[] {
  const p = (
    name: string,
    fg: string,
    bg: string,
    minRatio: 4.5 | 3.0,
    kind: 'normal-text' | 'large-text-or-ui'
  ): SemanticContrastPair => ({
    scheme,
    name: `[${scheme}] ${name}`,
    fg,
    bg,
    minRatio,
    kind,
  });

  return [
    p('textPrimary on canvas', tokens.textPrimary, tokens.canvas, 4.5, 'normal-text'),
    p('textPrimary on surface', tokens.textPrimary, tokens.surface, 4.5, 'normal-text'),
    p('textPrimary on surfaceSubtle', tokens.textPrimary, tokens.surfaceSubtle, 4.5, 'normal-text'),
    p('textPrimary on inputBg', tokens.textPrimary, tokens.inputBg, 4.5, 'normal-text'),
    p('textSecondary on canvas', tokens.textSecondary, tokens.canvas, 4.5, 'normal-text'),
    p('textSecondary on surface', tokens.textSecondary, tokens.surface, 4.5, 'normal-text'),
    p('textSecondary on surfaceSubtle', tokens.textSecondary, tokens.surfaceSubtle, 4.5, 'normal-text'),
    p('textMuted on canvas', tokens.textMuted, tokens.canvas, 4.5, 'normal-text'),
    p('textMuted on surface', tokens.textMuted, tokens.surface, 4.5, 'normal-text'),
    p('textMuted on surfaceSubtle', tokens.textMuted, tokens.surfaceSubtle, 4.5, 'normal-text'),
    p('textMuted placeholder on inputBg', tokens.textMuted, tokens.inputBg, 4.5, 'normal-text'),

    p('accentPrimaryFg on accentPrimary', tokens.accentPrimaryFg, tokens.accentPrimary, 4.5, 'normal-text'),
    p('accentPrimaryFg on accentPrimaryHover', tokens.accentPrimaryFg, tokens.accentPrimaryHover, 4.5, 'normal-text'),
    p('accentText on canvas', tokens.accentText, tokens.canvas, 4.5, 'normal-text'),
    p('accentText on surface', tokens.accentText, tokens.surface, 4.5, 'normal-text'),
    p('accentText on surfaceSubtle', tokens.accentText, tokens.surfaceSubtle, 4.5, 'normal-text'),
    p('accentSoftFg on accentSoft', tokens.accentSoftFg, tokens.accentSoft, 4.5, 'normal-text'),
    p('accentSoftFg on accentSoftHover', tokens.accentSoftFg, tokens.accentSoftHover, 4.5, 'normal-text'),
    p('warmSoftFg on warmSoft', tokens.warmSoftFg, tokens.warmSoft, 4.5, 'normal-text'),
    p('warmSoftFg on warmSoftHover', tokens.warmSoftFg, tokens.warmSoftHover, 4.5, 'normal-text'),

    p('border on canvas', tokens.border, tokens.canvas, 3.0, 'large-text-or-ui'),
    p('border on surface', tokens.border, tokens.surface, 3.0, 'large-text-or-ui'),
    p('border on surfaceSubtle', tokens.border, tokens.surfaceSubtle, 3.0, 'large-text-or-ui'),
    p('border on inputBg', tokens.border, tokens.inputBg, 3.0, 'large-text-or-ui'),
    p('accentSoftBorder on accentSoft', tokens.accentSoftBorder, tokens.accentSoft, 3.0, 'large-text-or-ui'),
    p('warmSoftBorder on warmSoft', tokens.warmSoftBorder, tokens.warmSoft, 3.0, 'large-text-or-ui'),
    p('focusRing on canvas', tokens.focusRing, tokens.canvas, 3.0, 'large-text-or-ui'),
    p('focusRing on surface', tokens.focusRing, tokens.surface, 3.0, 'large-text-or-ui'),

    p('status.success fg on bg', tokens.status.success.fg, tokens.status.success.bg, 4.5, 'normal-text'),
    p('status.success fg on surface', tokens.status.success.fg, tokens.surface, 4.5, 'normal-text'),
    p('status.success fg on canvas', tokens.status.success.fg, tokens.canvas, 4.5, 'normal-text'),
    p('status.success solidFg on solid', tokens.status.success.solidFg, tokens.status.success.solid, 4.5, 'normal-text'),
    p('status.success border on bg', tokens.status.success.border, tokens.status.success.bg, 3.0, 'large-text-or-ui'),

    p('status.warning fg on bg', tokens.status.warning.fg, tokens.status.warning.bg, 4.5, 'normal-text'),
    p('status.warning fg on surface', tokens.status.warning.fg, tokens.surface, 4.5, 'normal-text'),
    p('status.warning fg on canvas', tokens.status.warning.fg, tokens.canvas, 4.5, 'normal-text'),
    p('status.warning solidFg on solid', tokens.status.warning.solidFg, tokens.status.warning.solid, 4.5, 'normal-text'),
    p('status.warning border on bg', tokens.status.warning.border, tokens.status.warning.bg, 3.0, 'large-text-or-ui'),

    p('status.danger fg on bg', tokens.status.danger.fg, tokens.status.danger.bg, 4.5, 'normal-text'),
    p('status.danger fg on bgHover', tokens.status.danger.fg, tokens.status.danger.bgHover, 4.5, 'normal-text'),
    p('status.danger fg on surface', tokens.status.danger.fg, tokens.surface, 4.5, 'normal-text'),
    p('status.danger fg on canvas', tokens.status.danger.fg, tokens.canvas, 4.5, 'normal-text'),
    p('status.danger solidFg on solid', tokens.status.danger.solidFg, tokens.status.danger.solid, 4.5, 'normal-text'),
    p('status.danger border on bg', tokens.status.danger.border, tokens.status.danger.bg, 3.0, 'large-text-or-ui'),

    p('status.info fg on bg', tokens.status.info.fg, tokens.status.info.bg, 4.5, 'normal-text'),
    p('status.info fg on surface', tokens.status.info.fg, tokens.surface, 4.5, 'normal-text'),
    p('status.info fg on canvas', tokens.status.info.fg, tokens.canvas, 4.5, 'normal-text'),
    p('status.info solidFg on solid', tokens.status.info.solidFg, tokens.status.info.solid, 4.5, 'normal-text'),
    p('status.info border on bg', tokens.status.info.border, tokens.status.info.bg, 3.0, 'large-text-or-ui'),

    p('category.Attraction soft', tokens.category.Attraction.softFg, tokens.category.Attraction.softBg, 4.5, 'normal-text'),
    p('category.Attraction softBorder', tokens.category.Attraction.softBorder, tokens.category.Attraction.softBg, 3.0, 'large-text-or-ui'),
    p('category.Attraction solid', tokens.category.Attraction.solidFg, tokens.category.Attraction.solid, 4.5, 'normal-text'),
    p('category.Food soft', tokens.category.Food.softFg, tokens.category.Food.softBg, 4.5, 'normal-text'),
    p('category.Food softBorder', tokens.category.Food.softBorder, tokens.category.Food.softBg, 3.0, 'large-text-or-ui'),
    p('category.Food solid', tokens.category.Food.solidFg, tokens.category.Food.solid, 4.5, 'normal-text'),
    p('category.Hotel soft', tokens.category.Hotel.softFg, tokens.category.Hotel.softBg, 4.5, 'normal-text'),
    p('category.Hotel softBorder', tokens.category.Hotel.softBorder, tokens.category.Hotel.softBg, 3.0, 'large-text-or-ui'),
    p('category.Hotel solid', tokens.category.Hotel.solidFg, tokens.category.Hotel.solid, 4.5, 'normal-text'),
    p('category.Shopping soft', tokens.category.Shopping.softFg, tokens.category.Shopping.softBg, 4.5, 'normal-text'),
    p('category.Shopping softBorder', tokens.category.Shopping.softBorder, tokens.category.Shopping.softBg, 3.0, 'large-text-or-ui'),
    p('category.Shopping solid', tokens.category.Shopping.solidFg, tokens.category.Shopping.solid, 4.5, 'normal-text'),
    p('category.Transport soft', tokens.category.Transport.softFg, tokens.category.Transport.softBg, 4.5, 'normal-text'),
    p('category.Transport softBorder', tokens.category.Transport.softBorder, tokens.category.Transport.softBg, 3.0, 'large-text-or-ui'),
    p('category.Transport solid', tokens.category.Transport.solidFg, tokens.category.Transport.solid, 4.5, 'normal-text'),
    p('category.Other soft', tokens.category.Other.softFg, tokens.category.Other.softBg, 4.5, 'normal-text'),
    p('category.Other softBorder', tokens.category.Other.softBorder, tokens.category.Other.softBg, 3.0, 'large-text-or-ui'),
    p('category.Other solid', tokens.category.Other.solidFg, tokens.category.Other.solid, 4.5, 'normal-text'),
  ];
}

export const LIGHT_CONTRAST_PAIRS: readonly SemanticContrastPair[] =
  buildSemanticContrastPairs(lightSemantic, 'light');

export const DARK_CONTRAST_PAIRS: readonly SemanticContrastPair[] =
  buildSemanticContrastPairs(darkSemantic, 'dark');

export const SEMANTIC_CONTRAST_PAIRS: readonly SemanticContrastPair[] = [
  ...LIGHT_CONTRAST_PAIRS,
  ...DARK_CONTRAST_PAIRS,
];

export interface AppTheme {
  scheme: ColorScheme;
  isDark: boolean;
  primitives: typeof primitives;
  semantic: SemanticTokens;
  colors: ThemeColors;
  spacing: typeof spacing;
  radii: typeof radii;
  shadows: ThemeShadows;
  fontFamilies: typeof fontFamilies;
  typography: typeof typography;
}

export function getTheme(scheme: ColorScheme): AppTheme {
  return {
    scheme,
    isDark: scheme === 'dark',
    primitives,
    semantic: semanticThemes[scheme],
    colors: scheme === 'dark' ? darkColors : colors,
    spacing,
    radii,
    shadows: scheme === 'dark' ? darkShadows : shadows,
    fontFamilies,
    typography,
  };
}

export const theme: AppTheme = getTheme('light');
export const darkTheme: AppTheme = getTheme('dark');

export type Theme = AppTheme;
