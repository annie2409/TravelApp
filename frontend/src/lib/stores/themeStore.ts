import { create } from 'zustand';
import {
  THEME_STORAGE_KEY,
  type ColorScheme,
  type ThemeMode,
} from '@/lib/designTokens';

export function isValidThemeMode(value: unknown): value is ThemeMode {
  return value === 'system' || value === 'light' || value === 'dark';
}

export function getSystemColorScheme(): ColorScheme {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return 'light';
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function resolveColorScheme(mode: ThemeMode, systemScheme: ColorScheme = getSystemColorScheme()): ColorScheme {
  if (mode === 'light' || mode === 'dark') {
    return mode;
  }
  return systemScheme;
}

export function readStoredThemeMode(): ThemeMode {
  if (typeof window === 'undefined') return 'system';
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    return isValidThemeMode(raw) ? raw : 'system';
  } catch {
    return 'system';
  }
}

export function applyThemeToDocument(mode: ThemeMode, scheme: ColorScheme): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.dataset.theme = scheme;
  root.dataset.themePreference = mode;
  root.style.colorScheme = scheme;
}

interface ThemeState {
  mode: ThemeMode;
  scheme: ColorScheme;
  hydrated: boolean;
  hydrate: () => void;
  setMode: (mode: ThemeMode) => void;
  syncSystemScheme: (systemScheme: ColorScheme) => void;
}

export const useThemeStore = create<ThemeState>((set, get) => ({
  mode: 'system',
  scheme: 'light',
  hydrated: false,

  hydrate: () => {
    const mode = readStoredThemeMode();
    const scheme = resolveColorScheme(mode);
    applyThemeToDocument(mode, scheme);
    set({ mode, scheme, hydrated: true });
  },

  setMode: (mode: ThemeMode) => {
    const scheme = resolveColorScheme(mode);
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, mode);
      } catch {
        // Ignore storage write errors in restricted browsing contexts.
      }
    }
    applyThemeToDocument(mode, scheme);
    set({ mode, scheme, hydrated: true });
  },

  syncSystemScheme: (systemScheme: ColorScheme) => {
    const { mode } = get();
    if (mode !== 'system') return;
    applyThemeToDocument('system', systemScheme);
    set({ scheme: systemScheme });
  },
}));
