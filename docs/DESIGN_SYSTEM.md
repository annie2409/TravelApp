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

## WanderSync 5-Layer Map SDK Theme (`mapTheme.ts`)

Both Web (`frontend/src/lib/mapTheme.ts`) and Mobile (`mobile/src/theme/mapTheme.ts`) share a canonical, 1:1 parity-enforced **5-Layer Map SDK Design System** that switches instantaneously with `System` / `Light` / `Dark` Appearance.

### 1. SDK Capabilities & Styling Strategy

| Runtime | Map SDK | Styling Mechanism | Notes & Tradeoffs |
|---|---|---|---|
| **Web (`frontend/`)** | Google Maps JS API v3 (`@react-google-maps/api` / `@vis.gl/react-google-maps`) + vector cartographic fallback | `options.styles = getMapStyles(scheme)` (38 JSON rules) | **Important:** Passing a `mapId` in Maps JS API v3 silently disables client-side `options.styles` JSON unless styles are configured in Google Cloud Console. `getWebGoogleMapOptions(scheme)` omits `mapId` by default so Light & Dark JSON styles switch live in code with zero Cloud Console drift; an optional `cloudMapId` parameter supports future 3D vector tilt/`AdvancedMarkerElement`. |
| **Mobile — Android** | `react-native-maps` (Google Maps Android SDK v2) | `customMapStyle={getMapStyles(scheme)}` | Consumes the identical 38-rule JSON style array as Web (enforced via `assert.deepEqual`). |
| **Mobile — iOS** | `react-native-maps` (`PROVIDER_DEFAULT` Apple MapKit in Expo Go / standard builds; optional `PROVIDER_GOOGLE` in custom builds) | `userInterfaceStyle={isDark ? 'dark' : 'light'}`, `mapType="mutedStandard"`, `showsPointsOfInterest={false}` (`customMapStyle` also passed for `PROVIDER_GOOGLE`) | Apple MapKit ignores Google JSON `customMapStyle` and instead adapts via `userInterfaceStyle` + `mutedStandard` desaturated cartography while sharing identical custom React Native markers, cased polylines, controls, `mapPadding`, and callout cards. |

### 2. Google Logo, Attribution & Bottom-Right Chrome Rules

- **Mandatory Legal Attribution (Google Maps Platform ToS §3.2.3(b))**: Removing, hiding, cropping, or CSS-obscuring (`.gm-style-cc { display: none }`) the `Google` logo watermark or `Map data © Google` copyright notice violates Google Maps Platform Terms of Service and native SDK requirements.
- **Permitted Chrome Decluttering**: `DECLUTTERED_WEB_MAP_UI_OPTIONS` (`disableDefaultUI: true`, `keyboardShortcuts: false` — removes the bulky `"Keyboard shortcuts"` button, `clickableIcons: false`, `streetViewControl: false`, `mapTypeControl: false`, `fullscreenControl: false`, `zoomControl: false`, `cameraControl: false`, `rotateControl: false`, `scaleControl: false`) and `DECLUTTERED_MOBILE_MAP_UI_OPTIONS` (`toolbarEnabled: false`, `showsCompass: false`, `showsScale: false`, `showsTraffic: false`, `showsBuildings: false`, `showsIndoors: false`, `showsPointsOfInterest: false`) strip every non-essential control from the bottom-right corner.
- **Safe-Zone Padding (`mapPadding`)**: `padding.default` (`bottom: 28`) and `padding.withSelectedCard` (`bottom: 168`) keep camera bounds and floating place cards cleanly above legal attribution.
- **Zero-Google-Logo Future Option**: If zero third-party logo watermarks are ever required, swap the tile renderer to **MapLibre GL JS + MapLibre React Native** backed by **Protomaps PMTiles / OpenFreeMap / Stadia** vector tiles styled from `MAP_THEMES` (requiring only compact `© OpenStreetMap contributors` text attribution).

### 3. Five-Layer Map Token Specification

| Layer | Role | Light — `"Warm Linen & Coastal Sage"` | Dark — `"Botanical Night Pine"` |
|---|---|---|---|
| **Layer 1: Base Cartography** | Land / Man-made blocks | `#F0EEEA` / `#F7F5F0` (`#E7E3DC` stroke) | `#111A18` / `#16221F` (`#1E2E2A` stroke) |
| | Parks & nature reserves | `#DCEBE6` fill · `#28524C` label (`6.71:1`) | `#182D28` fill · `#8AC4B9` label (`7.43:1`) |
| | Coastal water bodies | `#C8DFDC` fill · `#385E59` label (`5.17:1`) | `#0B1416` fill · `#6F8F8A` label (`5.31:1`) |
| | Local & arterial roads | `#FAF8F5` / `#FFFFFF` fill · `#D8D1C7` casing | `#1E2E2A` / `#253833` fill · `#141F1C` casing |
| | Controlled highways | `#F3E1DA` fill · `#C86D51` / `#B58472` casing | `#35231E` fill · `#7D4E40` / `#6B4338` casing |
| | Primary / secondary labels | `#384B47` (`8.00:1`) / `#516560` (`5.36:1`) | `#C8D4D0` (`11.63:1`) / `#8FA39D` (`6.46:1`) |
| **Layer 2: POI Declutter** | Hidden commercial clutter | `poi.business`, `poi.medical`, `poi.government`, `poi.place_of_worship`, `poi.school`, `poi.sports_complex` (`visibility: "off"`) | Same 6 commercial/institutional POI classes hidden; `poi.park` & `transit.station` preserved |
| **Layer 3: Custom Markers** | Category numbered pins + halo | `Attraction` `#5B3FA8`, `Food` `#9E4714`, `Hotel` `#1E56A0`, `Shopping` `#9D2B63`, `Transport` `#1F6357`, `Other` `#4B5563` + `#FFFFFF` border + `#2F5D56` selection halo | Same `>= 4.5:1` solid category fills + `#111A18` pin border + `#78B3A8` selection halo |
| **Layer 4: Route Polylines** | Primary & day/alternate routes | Primary `#2F5D56` (`4px`) over `#FFFFFF` casing (`7px`); Day/alt `#C86D51` over `#FFFFFF` | Primary `#78B3A8` (`4px`) over `#111A18` casing (`7px`); Day/alt `#E08B70` over `#111A18` |
| **Layer 5: Map Chrome** | Floating controls & callouts | Day filter pills (`All Days`, `Day N`), custom `Fit` + `Zoom +/-` controls, and Selected Stop preview card (`surface`, `border`, `accentPrimary`) | Botanical-night `surface` (`#182421`), `border` (`#6F8580`), luminous sage active pills (`#78B3A8` + `#0E221F`) |

---

## Automated Enforcement & Cross-Platform Parity

Contrast, CSS sync, dynamic mobile styling, and cross-platform token alignment are mechanically enforced in CI:

- **Web (`frontend/src/__tests__/designTokens.contrast.test.ts` + `mapTheme.test.ts` + `MapComponent.test.tsx` + `AppearanceControl.test.tsx` + `e2e/appearance-dark-mode.browser.ts` + `e2e/map-theme.browser.ts`)**: Verifies all 134 Light + Dark `SEMANTIC_CONTRAST_PAIRS` plus 22 `MAP_THEME_CONTRAST_PAIRS`, asserts 1:1 Web/Mobile JSON map style parity and ToS-compliant decluttering, parses `globals.css` `:root` and `[data-theme="dark"]` blocks against `designTokens.ts`, and exercises `System` / `Light` / `Dark` persistence, map theme switching, and zero-FOUC behavior in Playwright.
- **Mobile (`mobile/scripts/test-design-tokens-contrast.mjs` + `mobile/scripts/test-map-theme.mjs` + `mobile/scripts/test-theme-preference.mjs`)**: Verifies all 134 semantic + 22 map contrast pairs, runs `assert.deepEqual` parity against `frontend/src/lib/designTokens.ts` and `frontend/src/lib/mapTheme.ts` for Light & Dark themes and map styles, and guards against static `StyleSheet.create` referencing `theme.colors` in `.tsx` components.

Run locally:

```sh
npm --prefix frontend test -- --ci designTokens.contrast.test.ts mapTheme.test.ts MapComponent.test.tsx AppearanceControl.test.tsx
npm --prefix mobile run test:contrast && npm --prefix mobile run test:map-theme && npm --prefix mobile run test:theme
```
