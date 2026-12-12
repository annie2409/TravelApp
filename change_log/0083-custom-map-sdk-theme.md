# 0083 — Custom 5-layer WanderSync Map SDK theme and decluttered chrome

- **Date (UTC)**: 2026-12-12
- **PR / Commit**: `cursor/custom-map-sdk-theme`
- **Type**: feat
- **Affects**: frontend | mobile | docs

## Summary

Introduces a unified 5-layer WanderSync Map SDK Design System across Web (`frontend/src/lib/mapTheme.ts`) and Mobile (`mobile/src/theme/mapTheme.ts`) with instant Light (`Warm Linen & Coastal Sage`) and Dark (`Botanical Night Pine`) cartography, POI decluttering, category numbered stop pins, contrast-cased route polylines, custom zoom/fit/day controls, and ToS-compliant bottom-right chrome decluttering.

## Why

Default Google/OS map palettes, noisy commercial POI icons, and stock bottom-right widgets (`Keyboard shortcuts`, Street View, camera/toolbar popups) clashed with WanderSync's 3-tier botanical-sage & warm-linen design system and competed visually with itinerary stops.

## How

- Added 38-rule Light & Dark JSON style arrays, 22 map contrast pairs, SVG stop pin builders, and cased route tokens in `frontend/src/lib/mapTheme.ts` and `mobile/src/theme/mapTheme.ts`, enforced for 1:1 parity in CI.
- Web (`MapComponent.tsx`): wired `getWebGoogleMapOptions` (`disableDefaultUI: true`, `keyboardShortcuts: false`, `clickableIcons: false`, omitting `mapId` by default so client JSON `styles` apply), dual cased `Polyline` routes, SVG markers, day filter pills, zoom/fit controls, selected-stop preview card, and an interactive cartographic vector fallback when browser tile keys are absent or restricted.
- Mobile (`MapCanvas.tsx`, `TripMapScreen.tsx`, `SequenceList.tsx`): wired `customMapStyle`, `userInterfaceStyle`, `mutedStandard`, `DECLUTTERED_MOBILE_MAP_UI_OPTIONS`, `mapPadding`, cased polylines, custom stop pins, day filter pills, zoom/fit controls, and selected-stop bottom card.
- Documented SDK capabilities, Google Maps ToS §3.2.3(b) attribution rules, and token tables in `docs/DESIGN_SYSTEM.md`.

## Migration / Rollout

None. Client JSON map styles switch live in code with zero Google Cloud Console configuration.
