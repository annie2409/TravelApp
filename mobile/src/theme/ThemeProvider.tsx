import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  Appearance,
  StyleSheet,
  useColorScheme as useRNColorScheme,
  type ImageStyle,
  type TextStyle,
  type ViewStyle,
} from 'react-native';

import {
  MOBILE_THEME_STORAGE_KEY,
  parseStoredThemeMode,
  resolveMobileColorScheme,
} from '@/theme/preference';
import {
  getTheme,
  type AppTheme,
  type ColorScheme,
  type ThemeMode,
} from '@/theme/tokens';

export interface ThemeContextValue extends AppTheme {
  mode: ThemeMode;
  hydrated: boolean;
  theme: AppTheme;
  setMode: (mode: ThemeMode) => void;
}

const defaultLightTheme = getTheme('light');

const ThemeContext = createContext<ThemeContextValue>({
  ...defaultLightTheme,
  mode: 'system',
  hydrated: false,
  theme: defaultLightTheme,
  setMode: () => undefined,
});

function syncNativeAppearance(mode: ThemeMode) {
  try {
    if (typeof Appearance.setColorScheme === 'function') {
      Appearance.setColorScheme(mode === 'system' ? 'unspecified' : mode);
    }
  } catch {
    // Ignore on platforms/runtimes where setColorScheme is unsupported.
  }
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const rnScheme = useRNColorScheme();
  const [osScheme, setOsScheme] = useState<'light' | 'dark' | null | undefined>(
    () => rnScheme ?? Appearance.getColorScheme()
  );
  const [mode, setModeState] = useState<ThemeMode>('system');
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setOsScheme(rnScheme ?? Appearance.getColorScheme());
  }, [rnScheme]);

  useEffect(() => {
    const sub = Appearance.addChangeListener(({ colorScheme }) => {
      setOsScheme(colorScheme);
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    let active = true;
    void AsyncStorage.getItem(MOBILE_THEME_STORAGE_KEY)
      .then((stored) => {
        if (!active) return;
        const parsed = parseStoredThemeMode(stored);
        setModeState(parsed);
        syncNativeAppearance(parsed);
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setHydrated(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const setMode = useCallback((nextMode: ThemeMode) => {
    setModeState(nextMode);
    syncNativeAppearance(nextMode);
    void AsyncStorage.setItem(MOBILE_THEME_STORAGE_KEY, nextMode).catch(
      () => undefined
    );
  }, []);

  const scheme: ColorScheme = resolveMobileColorScheme(mode, osScheme);
  const resolvedTheme = useMemo(() => getTheme(scheme), [scheme]);

  const value = useMemo<ThemeContextValue>(
    () => ({
      ...resolvedTheme,
      mode,
      hydrated,
      theme: resolvedTheme,
      setMode,
    }),
    [hydrated, mode, resolvedTheme, setMode]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}

type NamedStyles<T> = {
  [P in keyof T]: ViewStyle | TextStyle | ImageStyle;
};

export function useThemedStyles<T extends NamedStyles<T>>(
  factory: (theme: AppTheme) => T
): T {
  const { theme } = useTheme();
  return useMemo(() => StyleSheet.create(factory(theme)), [factory, theme]);
}
