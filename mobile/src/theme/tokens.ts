export const colors = {
  background: '#F0EEEA',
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
  danger: '#F2C3B9',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const radii = {
  sm: 8,
  md: 12,
  lg: 18,
  xl: 24,
} as const;

export const typography = {
  title: {
    fontSize: 34,
    lineHeight: 40,
    fontWeight: '700',
  },
  heading: {
    fontSize: 24,
    lineHeight: 30,
    fontWeight: '700',
  },
  body: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '400',
  },
  label: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '700',
  },
} as const;

export const theme = {
  colors,
  spacing,
  radii,
  typography,
} as const;

export type Theme = typeof theme;
