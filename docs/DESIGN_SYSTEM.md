# WanderSync Design System, Light & Dark Mode Guide

This document defines the shared 3-tier design system and `System` / `Light` / `Dark` Appearance architecture for the Next.js web app (`frontend/`) and Expo React Native app (`mobile/`). Engineers and coding agents must consume **Tier 2 semantic tokens** and **Tier 3 component variants** rather than pairing raw primitive colors or static module-load `StyleSheet.create` hex values.

## Brand Identity Principles

1. **Botanical-sage & warm-earth DNA in both Light and Dark modes:**
   - **Light Mode**: Warm alabaster canvas (`#F0EEEA`), crisp `#FFFFFF` elevated cards, deep botanical sage primary fills (`#2F5D56` + `#FFFFFF`), airy soft-sage pills (`#DCEBE6` + `#1B3935`), and warm clay secondary pills (`#F3E1DA` + `#5C2E23`).
   - **Dark Mode**: Deep botanical pine canvas (`#111A18`), elevated slate-forest cards (`#182421`), warm linen-ivory primary copy (`#F2EFE9`), luminous botanical sage primary fills (`#78B3A8` + `#0E221F`), deep sage pills (`#1D3833` + `#CFEAE3`), and warm roasted terracotta-clay secondary pills (`#3A241E` + `#F7DDD4`).
2. **Never place white text on mid-luminance pastel sage or clay.** Raw `#97B3AE` has a `2.24:1` ratio with `#FFFFFF` (failing WCAG 2.1 AA `4.5:1`). Always bind foreground and background tokens from the same semantic role.
3. **Every interactive UI boundary meets `>= 3.0:1` non-text contrast (WCAG 1.4.11).** Form controls, filter chips, and secondary buttons use `border` (`#857D73` light / `#6F8580` dark), while structural dividers use `border-subtle` (`#CFC7BC` light / `#2B3E39` dark).

---

## Architecture: 3-Tier Token Hierarchy & Appearance (`System` / `Light` / `Dark`)

| Tier | Purpose | Web source of truth | Mobile source of truth |
|---|---|---|---|
| **Tier 1 — Primitives** | Raw ramps (`sage`, `linen`, `pine`, `night`, `clay`, status/category scales), `4px` spacing grid, radii, shadows, font families (`Clash Display`, `Satoshi`) | `frontend/src/lib/designTokens.ts` (`primitives`), `:root` in `frontend/src/app/globals.css` | `mobile/src/theme/tokens.ts` (`primitives`, `spacing`, `radii`, `typography`) |
| **Tier 2 — Semantic tokens** | Intent-driven Light & Dark foreground/background/border pairs guaranteed to pass WCAG 2.1 AA (`>= 4.5:1` text, `>= 3.0:1` UI boundaries) | `lightSemantic` & `darkSemantic` in `designTokens.ts`, `:root` & `[data-theme="dark"]` in `globals.css` | `lightSemantic` & `darkSemantic` + `getTheme(scheme)` in `mobile/src/theme/tokens.ts` |
| **Tier 3 — Dynamic components** | Reusable buttons, chips, badges, inputs, cards, tabs, segmented controls, location search, and modals | `@layer components` in `globals.css`, `ThemeProvider.tsx`, `AppearanceControl.tsx` | `ThemeProvider` / `useTheme()` / `useThemedStyles()` + `mobile/src/components/ui/*` |

### Appearance Runtime (`System` | `Light` | `Dark`)

- **Default**: `system` — automatically follows OS `prefers-color-scheme` on web and `useColorScheme()` / `Appearance` on mobile (`"userInterfaceStyle": "automatic"` in `mobile/app.json`) in real time.
- **Web (`frontend/`)**:
  - Persists preference in `localStorage` under `wandersync-theme-preference`.
  - An inline synchronous `<script>` in `frontend/src/app/layout.tsx` sets `document.documentElement.dataset.theme` (`light` | `dark`), `dataset.themePreference`, and `style.colorScheme` before first paint so page loads never flash the wrong theme.
  - `useThemeStore` (`frontend/src/lib/stores/themeStore.ts`) + `ThemeProvider.tsx` listen to `matchMedia('(prefers-color-scheme: dark)')` and cross-tab `storage` events.
  - `AppearanceControl.tsx` provides compact header popovers (`Dashboard`, `TripHeader`, `Saved Places`, `Login`, `Verify`, `Join`) and full 3-option segmented radio groups (`ProfileModal`).
- **Mobile (`mobile/`)**:
  - Persists preference in `AsyncStorage` under `wandersync:theme-preference`.
  - `ThemeProvider` (`mobile/src/theme/ThemeProvider.tsx`) hydrates saved mode, subscribes to React Native `Appearance.addChangeListener` + `useColorScheme()`, calls `Appearance.setColorScheme`, updates `<StatusBar style={isDark ? 'light' : 'dark'} />`, and exposes `useTheme()` + memoized `useThemedStyles(createStyles)`.
  - `AppearanceSelector.tsx` renders a 3-option `System` / `Light` / `Dark` segmented control on `ProfileScreen` (`Profile & Settings`) and `LoginScreen`.

---

## Tier 2 Semantic Token Reference & Verified Contrast Ratios

### Light Mode (`lightSemantic` / `:root`)

| Semantic Role | Web CSS Variable | Mobile Token | Hex | Paired Against | Contrast Ratio | WCAG 2.1 Target |
|---|---|---|---|---|---|---|
| Canvas / Card / Input | `--canvas` / `--surface` / `--input-bg` | `colors.canvas` / `surface` / `inputBg` | `#F0EEEA` / `#FFFFFF` / `#F8F7F4` | — | — | Base surfaces |
| Primary text | `--text-primary` | `colors.textPrimary` | `#1E2B28` | `#F0EEEA` / `#FFFFFF` | **12.66:1** / **14.67:1** | `>= 4.5:1` (AAA) |
| Secondary text | `--text-secondary` | `colors.textSecondary` | `#384B47` | `#F0EEEA` / `#FFFFFF` | **8.00:1** / **9.27:1** | `>= 4.5:1` (AAA) |
| Muted / placeholder | `--text-muted` | `colors.textMuted` | `#516560` | `#F0EEEA` / `#FFFFFF` / `#F8F7F4` | **5.36:1** / **6.21:1** / **5.80:1** | `>= 4.5:1` (AA) |
| Primary solid CTA | `--accent-primary` + `--accent-primary-fg` | `colors.accentPrimary` + `accentPrimaryFg` | `#FFFFFF` on `#2F5D56` | Hover `#244A44` | **7.44:1** (**9.82:1**) | `>= 4.5:1` (AAA) |
| Interactive sage text | `--accent-text` | `colors.accentText` | `#28524C` | `#F0EEEA` / `#FFFFFF` | **7.55:1** / **8.74:1** | `>= 4.5:1` (AAA) |
| Soft sage / warm clay | `--accent-soft` / `--warm-soft` | `colors.accentSoft` / `warmSoft` | `#1B3935` on `#DCEBE6` / `#5C2E23` on `#F3E1DA` | Borders `#577E77` / `#A66F60` | **10.14:1** / **8.87:1** | `>= 4.5:1` (AAA) |
| UI control border | `--border` | `colors.border` | `#857D73` | `#F0EEEA` / `#FFFFFF` / `#F8F7F4` | **3.50:1** / **4.06:1** / **3.79:1** | `>= 3.0:1` (AA) |

### Dark Mode (`darkSemantic` / `[data-theme="dark"]`)

| Semantic Role | Web CSS Variable | Mobile Token | Hex | Paired Against | Contrast Ratio | WCAG 2.1 Target |
|---|---|---|---|---|---|---|
| Canvas / Card / Input | `--canvas` / `--surface` / `--input-bg` | `colors.canvas` / `surface` / `inputBg` | `#111A18` / `#182421` / `#141F1C` | Subtle `#21312D` | — | Botanical-night surfaces |
| Primary text | `--text-primary` | `colors.textPrimary` | `#F2EFE9` | `#111A18` / `#182421` | **15.44:1** / **13.93:1** | `>= 4.5:1` (AAA) |
| Secondary text | `--text-secondary` | `colors.textSecondary` | `#C8D4D0` | `#111A18` / `#182421` | **11.63:1** / **10.50:1** | `>= 4.5:1` (AAA) |
| Muted / placeholder | `--text-muted` | `colors.textMuted` | `#98ABA5` | `#111A18` / `#182421` / `#141F1C` | **7.35:1** / **6.63:1** / **7.00:1** | `>= 4.5:1` (AA+) |
| Primary solid CTA | `--accent-primary` + `--accent-primary-fg` | `colors.accentPrimary` + `accentPrimaryFg` | `#0E221F` on `#78B3A8` | Hover `#8FC3B9` | **6.95:1** (**8.42:1**) | `>= 4.5:1` (AA+) |
| Interactive sage text | `--accent-text` | `colors.accentText` | `#8AC4B9` | `#111A18` / `#182421` | **9.01:1** / **8.13:1** | `>= 4.5:1` (AAA) |
| Soft sage / warm clay | `--accent-soft` / `--warm-soft` | `colors.accentSoft` / `warmSoft` | `#CFEAE3` on `#1D3833` / `#F7DDD4` on `#3A241E` | Borders `#68A59A` / `#BA7D6C` | **9.92:1** / **11.20:1** | `>= 4.5:1` (AAA) |
| UI control border | `--border` | `colors.border` | `#6F8580` | `#111A18` / `#182421` / `#21312D` | **4.51:1** / **4.07:1** / **3.46:1** | `>= 3.0:1` (AA) |
| Status (`success`, `warning`, `danger`, `info`) | `--status-*-{bg,fg,border}` | `colors.status.*` | `#BDEFD4` / `#FBE0A6` / `#FCCAC3` / `#C4E0FA` | On tinted `bg` & `#182421` | **10.44:1 – 13.89:1** | `>= 4.5:1` (AAA) |

---

## Automated Enforcement & Cross-Platform Parity

Contrast, CSS sync, dynamic mobile styling, and cross-platform token alignment are mechanically enforced in CI:

- **Web (`frontend/src/__tests__/designTokens.contrast.test.ts` + `AppearanceControl.test.tsx` + `e2e/appearance-dark-mode.browser.ts`)**: Verifies all 134 Light + Dark `SEMANTIC_CONTRAST_PAIRS`, parses `globals.css` `:root` and `[data-theme="dark"]` blocks against `designTokens.ts`, and exercises `System` / `Light` / `Dark` persistence and zero-FOUC behavior in Playwright.
- **Mobile (`mobile/scripts/test-design-tokens-contrast.mjs` + `mobile/scripts/test-theme-preference.mjs`)**: Verifies all 134 Light + Dark semantic pairs, runs `assert.deepEqual` parity against `frontend/src/lib/designTokens.ts` for both `lightSemantic` and `darkSemantic`, and guards against static `StyleSheet.create` referencing `theme.colors` in `.tsx` components.

Run locally:

```sh
npm --prefix frontend test -- --ci designTokens.contrast.test.ts AppearanceControl.test.tsx
npm --prefix mobile run test:contrast && npm --prefix mobile run test:theme
```
