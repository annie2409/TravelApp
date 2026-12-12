'use client';

import { useEffect } from 'react';
import { THEME_STORAGE_KEY } from '@/lib/designTokens';
import {
  applyThemeToDocument,
  isValidThemeMode,
  resolveColorScheme,
  useThemeStore,
} from '@/lib/stores/themeStore';

export default function ThemeProvider({ children }: { children: React.ReactNode }) {
  const hydrate = useThemeStore((s) => s.hydrate);
  const syncSystemScheme = useThemeStore((s) => s.syncSystemScheme);

  useEffect(() => {
    hydrate();

    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }

    const mql = window.matchMedia('(prefers-color-scheme: dark)');
    const handleMediaChange = (event: MediaQueryListEvent) => {
      syncSystemScheme(event.matches ? 'dark' : 'light');
    };

    const handleStorage = (event: StorageEvent) => {
      if (event.key !== THEME_STORAGE_KEY) return;
      const nextMode = isValidThemeMode(event.newValue) ? event.newValue : 'system';
      const nextScheme = resolveColorScheme(nextMode);
      applyThemeToDocument(nextMode, nextScheme);
      useThemeStore.setState({ mode: nextMode, scheme: nextScheme, hydrated: true });
    };

    mql.addEventListener('change', handleMediaChange);
    window.addEventListener('storage', handleStorage);
    return () => {
      mql.removeEventListener('change', handleMediaChange);
      window.removeEventListener('storage', handleStorage);
    };
  }, [hydrate, syncSystemScheme]);

  return <>{children}</>;
}
