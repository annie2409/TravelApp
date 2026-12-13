# 0086 — Joyful cartoon travel app icon across mobile and web

- **Date (UTC)**: 2026-12-13
- **PR / Commit**: `cursor/cartoon-travel-app-icon-d140`
- **Type**: feat
- **Affects**: frontend | mobile

## Summary

Replaced the generic geometric line-art globe icon with a warm, slightly cartoonish travel app icon across Mobile (`mobile/`) and Web (`frontend/`). The new artwork depicts a chubby smiling airplane soaring along a bouncy dotted flight trail from a terracotta location pin over a sunny folded map against a Coastal Sage sky, with zero text inside the icon.

## Why

The previous sparse monochrome wireframe globe read as a generic network utility rather than a joyful travel planner, and `frontend/src/app/` had no static `favicon.ico`, `icon.png`, or `apple-icon.png` assets at all.

## How

- Updated `mobile/assets/icon.png` (`1024x1024` opaque full-bleed RGB with no pre-baked rounded corners), `android-icon-foreground.png` (`1024x1024` transparent RGBA centered within `56.8%` diameter inside Android's `66%` safe circle), `android-icon-background.png` (`1024x1024` Coastal Sage sky), `android-icon-monochrome.png` (Android 13+ silhouette), `splash-icon.png`, and `favicon.png`.
- Added `scripts/sync-android-launcher-icons.mjs` and wired it into `scripts/mobile-android-release.sh` so existing local `mobile/android` trees refresh `mipmap-mdpi`..`mipmap-xxxhdpi` and `drawable-*` splash assets without wiping `debug.keystore` or Gradle caches.
- Added static Next.js App Router icons in `frontend/src/app/` (`favicon.ico`, `icon.png`, `apple-icon.png`) plus automated PNG/ICO geometry and safe-zone tests in `mobile/scripts/test-app-icons.mjs` and `frontend/src/__tests__/appIcons.test.ts`.

## Migration / Rollout

None.
