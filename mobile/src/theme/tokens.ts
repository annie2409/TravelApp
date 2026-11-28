/**
 * Mobile theme tokens mirrored from frontend/src/app/globals.css
 * and frontend/tailwind.config.js (WanderSync sage / sand / ink system).
 */

export const colors = {
  // Core surfaces & text (CSS :root)
  background: '#F0EEEA',
  backgroundSecondary: '#ffffff',
  surface: '#ffffff',
  surfaceHover: '#F0DDD6',
  border: '#D6CBBF',
  borderLight: '#e5ded8',
  textPrimary: '#2c3a37',
  textSecondary: '#4a5c58',
  textMuted: '#6f807c',
  accent: '#97B3AE',
  accentHover: '#7fa19c',
  accentDim: 'rgba(151, 179, 174, 0.15)',
  ocean: '#97B3AE',
  danger: '#F2C3B9',
  success: '#97B3AE',
  onAccent: '#ffffff',

  // Sand scale (pastel sage / peach)
  sand: {
    50: '#F0DDD6',
    100: '#D2E0D3',
    200: '#c5d8c7',
    300: '#97B3AE',
    400: '#97B3AE',
    500: '#7fa19c',
    600: '#688a85',
    700: '#52736e',
    800: '#3c5b57',
    900: '#27423e',
  },

  // Ink scale (light-theme mapping from web)
  ink: {
    50: '#1b2624',
    100: '#2c3a37',
    200: '#4a5c58',
    300: '#6f807c',
    400: '#8c9c98',
    500: '#a9b7b4',
    600: '#c6d2cf',
    700: '#D6CBBF',
    800: '#F0DDD6',
    850: '#F0EEEA',
    900: '#F0EEEA',
    950: '#ffffff',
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
  // Aliases kept for earlier scaffold call sites
  xxl: 32,
} as const;

/**
 * Radii: web uses rounded-xl (12) for buttons/inputs and rounded-2xl (16) for cards.
 */
export const radii = {
  sm: 8,
  md: 12, // rounded-xl
  lg: 16, // rounded-2xl
  xl: 24,
  full: 9999,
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
  /** Brand wordmark — web: font-display text-2xl font-semibold tracking-tight */
  brand: {
    fontFamily: fontFamilies.displaySemibold,
    fontSize: 24,
    lineHeight: 30,
    letterSpacing: -0.4,
  },
  /** Page title — web: font-display text-3xl font-semibold tracking-tight */
  title: {
    fontFamily: fontFamilies.displaySemibold,
    fontSize: 30,
    lineHeight: 36,
    letterSpacing: -0.5,
  },
  /** Section title — web: .section-title / text-2xl */
  heading: {
    fontFamily: fontFamilies.displaySemibold,
    fontSize: 24,
    lineHeight: 30,
    letterSpacing: -0.3,
  },
  /** Card / modal title — web: text-xl font-semibold */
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
  /** Web: text-sm */
  caption: {
    fontFamily: fontFamilies.body,
    fontSize: 14,
    lineHeight: 20,
  },
  /** Web: .label — text-xs font-medium uppercase tracking-wide */
  label: {
    fontFamily: fontFamilies.bodyMedium,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.8,
    textTransform: 'uppercase' as const,
  },
  /** Primary button label — web: text-sm font-medium */
  button: {
    fontFamily: fontFamilies.bodyMedium,
    fontSize: 14,
    lineHeight: 18,
  },
  /** Muted tagline — web: text-sm / text-xs muted */
  muted: {
    fontFamily: fontFamilies.body,
    fontSize: 14,
    lineHeight: 20,
  },
  eyebrow: {
    fontFamily: fontFamilies.bodyMedium,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 1,
    textTransform: 'uppercase' as const,
  },
} as const;

export const theme = {
  colors,
  spacing,
  radii,
  fontFamilies,
  typography,
} as const;

export type Theme = typeof theme;
