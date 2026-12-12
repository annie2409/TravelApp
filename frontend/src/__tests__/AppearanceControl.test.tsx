import { act, fireEvent, render, screen } from '@testing-library/react';
import AppearanceControl from '@/components/ui/AppearanceControl';
import ThemeProvider from '@/components/ui/ThemeProvider';
import { THEME_STORAGE_KEY } from '@/lib/designTokens';
import { useThemeStore } from '@/lib/stores/themeStore';

describe('AppearanceControl & ThemeProvider (System / Light / Dark)', () => {
  let systemDark = false;
  let listeners: Array<(e: MediaQueryListEvent) => void> = [];

  beforeEach(() => {
    systemDark = false;
    listeners = [];
    window.localStorage.clear();
    document.documentElement.removeAttribute('data-theme');
    document.documentElement.removeAttribute('data-theme-preference');
    document.documentElement.style.colorScheme = '';
    useThemeStore.setState({ mode: 'system', scheme: 'light', hydrated: false });

    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: jest.fn().mockImplementation((query: string) => ({
        matches: query.includes('dark') ? systemDark : !systemDark,
        media: query,
        onchange: null,
        addEventListener: (_event: string, cb: (e: MediaQueryListEvent) => void) => {
          listeners.push(cb);
        },
        removeEventListener: (_event: string, cb: (e: MediaQueryListEvent) => void) => {
          listeners = listeners.filter((l) => l !== cb);
        },
        addListener: jest.fn(),
        removeListener: jest.fn(),
        dispatchEvent: jest.fn(),
      })),
    });
  });

  it('defaults to System and follows OS prefers-color-scheme changes in real time', () => {
    render(
      <ThemeProvider>
        <AppearanceControl variant="segmented" />
      </ThemeProvider>
    );

    expect(screen.getByRole('radio', { name: 'System' })).toHaveAttribute('aria-checked', 'true');
    expect(document.documentElement.dataset.theme).toBe('light');

    act(() => {
      systemDark = true;
      for (const listener of listeners) {
        listener({ matches: true } as MediaQueryListEvent);
      }
    });

    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(document.documentElement.style.colorScheme).toBe('dark');
  });

  it('switches explicitly between Dark, Light, and System and persists to localStorage', () => {
    render(
      <ThemeProvider>
        <AppearanceControl variant="compact" />
      </ThemeProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: 'Appearance' }));
    fireEvent.click(screen.getByRole('radio', { name: 'Dark' }));

    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(document.documentElement.dataset.themePreference).toBe('dark');

    fireEvent.click(screen.getByRole('button', { name: 'Appearance' }));
    fireEvent.click(screen.getByRole('radio', { name: 'Light' }));

    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('light');
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(document.documentElement.dataset.themePreference).toBe('light');
  });
});
