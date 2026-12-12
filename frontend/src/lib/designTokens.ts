/**
 * WanderSync 3-Tier Design System Tokens (Web)
 *
 * Tier 1 — Primitives: raw botanical sage, warm linen/stone, pine charcoal, night forest, clay, and status scales.
 * Tier 2 — Semantic tokens: role-based Light & Dark mode surface, text, accent, border, focus, status, and category pairs
 *          with verified WCAG 2.1 AA contrast (>= 4.5:1 normal text, >= 3.0:1 large text & UI controls).
 * Tier 3 — Component variant class helpers and shared visual maps.
 *
 * Mirrored 1:1 with `mobile/src/theme/tokens.ts` so Web and React Native stay visually aligned across Light & Dark modes.
 */

export type ThemeMode = 'system' | 'light' | 'dark';
export type ColorScheme = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'wandersync-theme-preference';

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
    950: '#111A18', // Deep botanical forest canvas
    900: '#141F1C', // Recessed dark input surface
    850: '#182421', // Elevated dark card / modal surface
    800: '#21312D', // Subtle dark container / pill surface
    750: '#2A3D38', // Muted hover surface
    700: '#2B3E39', // Subtle structural divider
    500: '#6F8580', // >= 3.4:1 dark UI control boundary
    400: '#8DA39D', // Strong hover control border
    300: '#98ABA5', // Dark muted metadata & placeholder
    200: '#C8D4D0', // Dark secondary mist copy
    100: '#F2EFE9', // Warm linen-ivory primary copy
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
  spacing: {
    xs: 4,
    sm: 8,
    md: 12,
    lg: 16,
    xl: 20,
    '2xl': 24,
    '3xl': 32,
    '4xl': 40,
  },
  radii: {
    sm: 8,
    md: 12,
    lg: 16,
    xl: 24,
    full: 9999,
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

  // Disabled controls (WCAG-exempt, intentionally calm stone)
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

/** Solid category fills (>= 4.5:1 with `#FFFFFF`) used by FullCalendar events and Map pins. */
export const CATEGORY_SOLID_COLORS: Record<string, string> = {
  Attraction: lightSemantic.category.Attraction.solid,
  Food: lightSemantic.category.Food.solid,
  Hotel: lightSemantic.category.Hotel.solid,
  Shopping: lightSemantic.category.Shopping.solid,
  Transport: lightSemantic.category.Transport.solid,
  Other: lightSemantic.category.Other.solid,
};

export function getCategorySolidColor(category?: string | null): string {
  if (!category) return CATEGORY_SOLID_COLORS.Attraction;
  return CATEGORY_SOLID_COLORS[category] ?? CATEGORY_SOLID_COLORS.Other;
}

/** Theme-reactive CSS variable class triplets for soft category badges on Light & Dark cards. */
export const CATEGORY_BADGE_CLASSES: Record<string, string> = {
  Attraction: 'bg-[var(--cat-attraction-bg)] text-[var(--cat-attraction-fg)] border-[var(--cat-attraction-border)]',
  Food: 'bg-[var(--cat-food-bg)] text-[var(--cat-food-fg)] border-[var(--cat-food-border)]',
  Hotel: 'bg-[var(--cat-hotel-bg)] text-[var(--cat-hotel-fg)] border-[var(--cat-hotel-border)]',
  Shopping: 'bg-[var(--cat-shopping-bg)] text-[var(--cat-shopping-fg)] border-[var(--cat-shopping-border)]',
  Transport: 'bg-[var(--cat-transport-bg)] text-[var(--cat-transport-fg)] border-[var(--cat-transport-border)]',
  Other: 'bg-[var(--cat-other-bg)] text-[var(--cat-other-fg)] border-[var(--cat-other-border)]',
};

export function getCategoryBadgeClasses(category?: string | null): string {
  if (!category) return CATEGORY_BADGE_CLASSES.Attraction;
  return CATEGORY_BADGE_CLASSES[category] ?? CATEGORY_BADGE_CLASSES.Other;
}

export function getStatusBadgeClasses(status?: string | null): string {
  switch (status?.toLowerCase()) {
    case 'completed':
      return 'badge-success';
    case 'booked':
      return 'badge-info';
    case 'planned':
    default:
      return 'badge-warning';
  }
}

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
    // Core typography across all container surfaces
    p('text-primary on canvas', tokens.textPrimary, tokens.canvas, 4.5, 'normal-text'),
    p('text-primary on surface', tokens.textPrimary, tokens.surface, 4.5, 'normal-text'),
    p('text-primary on surface-subtle', tokens.textPrimary, tokens.surfaceSubtle, 4.5, 'normal-text'),
    p('text-primary on input-bg', tokens.textPrimary, tokens.inputBg, 4.5, 'normal-text'),
    p('text-secondary on canvas', tokens.textSecondary, tokens.canvas, 4.5, 'normal-text'),
    p('text-secondary on surface', tokens.textSecondary, tokens.surface, 4.5, 'normal-text'),
    p('text-secondary on surface-subtle', tokens.textSecondary, tokens.surfaceSubtle, 4.5, 'normal-text'),
    p('text-muted on canvas', tokens.textMuted, tokens.canvas, 4.5, 'normal-text'),
    p('text-muted on surface', tokens.textMuted, tokens.surface, 4.5, 'normal-text'),
    p('text-muted on surface-subtle', tokens.textMuted, tokens.surfaceSubtle, 4.5, 'normal-text'),
    p('text-muted placeholder on input-bg', tokens.textMuted, tokens.inputBg, 4.5, 'normal-text'),

    // Botanical sage solid & soft accents
    p('accent-primary-fg on accent-primary', tokens.accentPrimaryFg, tokens.accentPrimary, 4.5, 'normal-text'),
    p('accent-primary-fg on accent-primary-hover', tokens.accentPrimaryFg, tokens.accentPrimaryHover, 4.5, 'normal-text'),
    p('accent-text on canvas', tokens.accentText, tokens.canvas, 4.5, 'normal-text'),
    p('accent-text on surface', tokens.accentText, tokens.surface, 4.5, 'normal-text'),
    p('accent-text on surface-subtle', tokens.accentText, tokens.surfaceSubtle, 4.5, 'normal-text'),
    p('accent-soft-fg on accent-soft', tokens.accentSoftFg, tokens.accentSoft, 4.5, 'normal-text'),
    p('accent-soft-fg on accent-soft-hover', tokens.accentSoftFg, tokens.accentSoftHover, 4.5, 'normal-text'),
    p('warm-soft-fg on warm-soft', tokens.warmSoftFg, tokens.warmSoft, 4.5, 'normal-text'),
    p('warm-soft-fg on warm-soft-hover', tokens.warmSoftFg, tokens.warmSoftHover, 4.5, 'normal-text'),

    // Interactive UI boundaries & focus rings (WCAG 1.4.11 >= 3.0:1)
    p('border on canvas', tokens.border, tokens.canvas, 3.0, 'large-text-or-ui'),
    p('border on surface', tokens.border, tokens.surface, 3.0, 'large-text-or-ui'),
    p('border on surface-subtle', tokens.border, tokens.surfaceSubtle, 3.0, 'large-text-or-ui'),
    p('border on input-bg', tokens.border, tokens.inputBg, 3.0, 'large-text-or-ui'),
    p('accent-soft-border on accent-soft', tokens.accentSoftBorder, tokens.accentSoft, 3.0, 'large-text-or-ui'),
    p('warm-soft-border on warm-soft', tokens.warmSoftBorder, tokens.warmSoft, 3.0, 'large-text-or-ui'),
    p('focus-ring on canvas', tokens.focusRing, tokens.canvas, 3.0, 'large-text-or-ui'),
    p('focus-ring on surface', tokens.focusRing, tokens.surface, 3.0, 'large-text-or-ui'),

    // Semantic status pairs (soft badges, standalone status copy, and solid counter badges)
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

    // Category soft & solid pairs (cards, calendar events, map pins)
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

/**
 * Exhaustive manifest of Light + Dark semantic foreground/background pairs that must meet WCAG 2.1 AA.
 */
export const SEMANTIC_CONTRAST_PAIRS: readonly SemanticContrastPair[] = [
  ...LIGHT_CONTRAST_PAIRS,
  ...DARK_CONTRAST_PAIRS,
];
