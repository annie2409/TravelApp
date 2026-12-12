# 0079 — Full 3-tier design system adoption and Light/Dark Appearance settings

- **Date (UTC)**: 2026-12-12
- **PR / Commit**: `cursor/design-system-dark-mode`
- **Type**: feat
- **Affects**: frontend | mobile | docs

## Summary

Completed 100% 3-tier semantic design-system adoption across every web (`frontend/`) and mobile (`mobile/`) screen and added full Light & Dark Mode support with `System` / `Light` / `Dark` Appearance settings. Both platforms default to `System`, react live to OS theme toggles, and pass 134 automated WCAG 2.1 AA contrast assertions.

## Why

Remaining hardcoded light surfaces (`bg-white`, `bg-slate-50`, `text-[#2c3a37]`, `bg-red-50`) and static module-load React Native `StyleSheet.create` objects prevented cohesive dark-mode rendering and runtime theme switching.

## How

- Added botanical-night `darkSemantic` tokens (`#111A18` canvas, `#182421` surface, `#F2EFE9` copy, `#78B3A8` sage CTA, dark category/status pairs) in `frontend/src/lib/designTokens.ts`, `frontend/src/app/globals.css` (`[data-theme="dark"]`), and `mobile/src/theme/tokens.ts`.
- Web: added `themeStore.ts`, `ThemeProvider.tsx`, `AppearanceControl.tsx` (`Dashboard`, `TripHeader`, `Places`, `ProfileModal`, `Login`/`Verify`/`Join`), and a pre-paint inline `<script>` in `layout.tsx` (`wandersync-theme-preference`).
- Mobile: set `"userInterfaceStyle": "automatic"` in `app.json`, built `ThemeProvider` / `useTheme()` / `useThemedStyles()` (`wandersync:theme-preference` in `AsyncStorage`), added `AppearanceSelector` on `ProfileScreen` and `LoginScreen`, and migrated all UI primitives, screens, modals, maps, and `LocationSearch` off static `StyleSheet.create`.
- Extended `designTokens.contrast.test.ts`, `test-design-tokens-contrast.mjs`, `test-theme-preference.mjs`, and Playwright `appearance-dark-mode.browser.ts`.

## Migration / Rollout

None. Existing users default cleanly to `System` appearance.
