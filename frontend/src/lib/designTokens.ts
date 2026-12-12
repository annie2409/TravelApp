/**
 * WanderSync 3-Tier Design System Tokens (Web)
 *
 * Tier 1 — Primitives: raw botanical sage, warm linen/stone, pine charcoal, clay, and status scales.
 * Tier 2 — Semantic tokens: role-based surface, text, accent, border, focus, status, and category pairs
 *          with verified WCAG 2.1 AA contrast (>= 4.5:1 normal text, >= 3.0:1 large text & UI controls).
 * Tier 3 — Component variant class helpers and shared visual maps.
 *
 * Mirrored 1:1 with `mobile/src/theme/tokens.ts` so Web and React Native stay visually aligned.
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

/** Solid category fills (>= 4.5:1 with `#FFFFFF`) used by FullCalendar events and Map pins. */
export const CATEGORY_SOLID_COLORS: Record<string, string> = {
  Attraction: semantic.category.Attraction.solid,
  Food: semantic.category.Food.solid,
  Hotel: semantic.category.Hotel.solid,
  Shopping: semantic.category.Shopping.solid,
  Transport: semantic.category.Transport.solid,
  Other: semantic.category.Other.solid,
};

export function getCategorySolidColor(category?: string | null): string {
  if (!category) return CATEGORY_SOLID_COLORS.Attraction;
  return CATEGORY_SOLID_COLORS[category] ?? CATEGORY_SOLID_COLORS.Other;
}

/** Tailwind class triplets for soft category badges on white/linen cards. */
export const CATEGORY_BADGE_CLASSES: Record<string, string> = {
  Attraction: 'bg-[#EDE7FA] text-[#432889] border-[#8B72CE]',
  Food: 'bg-[#FCE9DC] text-[#7C340B] border-[#C97A4B]',
  Hotel: 'bg-[#E0ECF8] text-[#1D4B7A] border-[#5B8EC2]',
  Shopping: 'bg-[#F9E3EE] text-[#7D1E4D] border-[#C46894]',
  Transport: 'bg-[#DCEBE6] text-[#1B3935] border-[#577E77]',
  Other: 'bg-[#E7E3DC] text-[#384B47] border-[#857D73]',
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
  name: string;
  fg: string;
  bg: string;
  minRatio: 4.5 | 3.0;
  kind: 'normal-text' | 'large-text-or-ui';
}

/**
 * Exhaustive manifest of semantic foreground/background pairs that must meet WCAG 2.1 AA.
 */
export const SEMANTIC_CONTRAST_PAIRS: readonly SemanticContrastPair[] = [
  // Core typography across all container surfaces
  { name: 'text-primary on canvas', fg: semantic.textPrimary, bg: semantic.canvas, minRatio: 4.5, kind: 'normal-text' },
  { name: 'text-primary on surface', fg: semantic.textPrimary, bg: semantic.surface, minRatio: 4.5, kind: 'normal-text' },
  { name: 'text-primary on surface-subtle', fg: semantic.textPrimary, bg: semantic.surfaceSubtle, minRatio: 4.5, kind: 'normal-text' },
  { name: 'text-primary on input-bg', fg: semantic.textPrimary, bg: semantic.inputBg, minRatio: 4.5, kind: 'normal-text' },
  { name: 'text-secondary on canvas', fg: semantic.textSecondary, bg: semantic.canvas, minRatio: 4.5, kind: 'normal-text' },
  { name: 'text-secondary on surface', fg: semantic.textSecondary, bg: semantic.surface, minRatio: 4.5, kind: 'normal-text' },
  { name: 'text-secondary on surface-subtle', fg: semantic.textSecondary, bg: semantic.surfaceSubtle, minRatio: 4.5, kind: 'normal-text' },
  { name: 'text-muted on canvas', fg: semantic.textMuted, bg: semantic.canvas, minRatio: 4.5, kind: 'normal-text' },
  { name: 'text-muted on surface', fg: semantic.textMuted, bg: semantic.surface, minRatio: 4.5, kind: 'normal-text' },
  { name: 'text-muted on surface-subtle', fg: semantic.textMuted, bg: semantic.surfaceSubtle, minRatio: 4.5, kind: 'normal-text' },
  { name: 'text-muted placeholder on input-bg', fg: semantic.textMuted, bg: semantic.inputBg, minRatio: 4.5, kind: 'normal-text' },

  // Botanical sage solid & soft accents (prevents white-on-light-green regressions)
  { name: 'accent-primary-fg on accent-primary', fg: semantic.accentPrimaryFg, bg: semantic.accentPrimary, minRatio: 4.5, kind: 'normal-text' },
  { name: 'accent-primary-fg on accent-primary-hover', fg: semantic.accentPrimaryFg, bg: semantic.accentPrimaryHover, minRatio: 4.5, kind: 'normal-text' },
  { name: 'accent-text on canvas', fg: semantic.accentText, bg: semantic.canvas, minRatio: 4.5, kind: 'normal-text' },
  { name: 'accent-text on surface', fg: semantic.accentText, bg: semantic.surface, minRatio: 4.5, kind: 'normal-text' },
  { name: 'accent-text on surface-subtle', fg: semantic.accentText, bg: semantic.surfaceSubtle, minRatio: 4.5, kind: 'normal-text' },
  { name: 'accent-soft-fg on accent-soft', fg: semantic.accentSoftFg, bg: semantic.accentSoft, minRatio: 4.5, kind: 'normal-text' },
  { name: 'accent-soft-fg on accent-soft-hover', fg: semantic.accentSoftFg, bg: semantic.accentSoftHover, minRatio: 4.5, kind: 'normal-text' },
  { name: 'warm-soft-fg on warm-soft', fg: semantic.warmSoftFg, bg: semantic.warmSoft, minRatio: 4.5, kind: 'normal-text' },
  { name: 'warm-soft-fg on warm-soft-hover', fg: semantic.warmSoftFg, bg: semantic.warmSoftHover, minRatio: 4.5, kind: 'normal-text' },

  // Interactive UI boundaries & focus rings (WCAG 1.4.11 >= 3.0:1)
  { name: 'border on canvas', fg: semantic.border, bg: semantic.canvas, minRatio: 3.0, kind: 'large-text-or-ui' },
  { name: 'border on surface', fg: semantic.border, bg: semantic.surface, minRatio: 3.0, kind: 'large-text-or-ui' },
  { name: 'border on surface-subtle', fg: semantic.border, bg: semantic.surfaceSubtle, minRatio: 3.0, kind: 'large-text-or-ui' },
  { name: 'border on input-bg', fg: semantic.border, bg: semantic.inputBg, minRatio: 3.0, kind: 'large-text-or-ui' },
  { name: 'accent-soft-border on accent-soft', fg: semantic.accentSoftBorder, bg: semantic.accentSoft, minRatio: 3.0, kind: 'large-text-or-ui' },
  { name: 'focus-ring on canvas', fg: semantic.focusRing, bg: semantic.canvas, minRatio: 3.0, kind: 'large-text-or-ui' },
  { name: 'focus-ring on surface', fg: semantic.focusRing, bg: semantic.surface, minRatio: 3.0, kind: 'large-text-or-ui' },

  // Semantic status pairs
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

  // Category soft & solid pairs (cards, calendar events, map pins)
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
