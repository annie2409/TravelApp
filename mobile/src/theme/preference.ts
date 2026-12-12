import type { ColorScheme, ThemeMode } from './tokens';

export const MOBILE_THEME_STORAGE_KEY = 'wandersync:theme-preference';

export function isValidThemeMode(value: unknown): value is ThemeMode {
  return value === 'system' || value === 'light' || value === 'dark';
}

export function parseStoredThemeMode(raw: string | null | undefined): ThemeMode {
  return isValidThemeMode(raw) ? raw : 'system';
}

export function resolveMobileColorScheme(
  mode: ThemeMode,
  systemScheme: 'light' | 'dark' | null | undefined
): ColorScheme {
  if (mode === 'light' || mode === 'dark') {
    return mode;
  }
  return systemScheme === 'dark' ? 'dark' : 'light';
}
