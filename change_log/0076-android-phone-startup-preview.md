# 0076 — Android phone startup and preview builds

- **Date (UTC)**: 2026-12-09
- **PR / Commit**: TBD
- **Type**: fix
- **Affects**: mobile / docs / ci

## Summary
Adds `expo-dev-client`, an `android:device` install path, and preview APK
packaging that bundles JavaScript so physical phones are not stuck on the
Metro “Unable to load script” red screen when USB forwarding drops.

## Why
EAS `development` requested a development client without the dependency, and
default start scripts did not force Expo Go once a custom client exists.

## How
- Depend on `expo-dev-client`; keep day-to-day scripts on `--go`
- Preview profile: `assembleRelease`, `developmentClient: false`
- Mobile CI exports Android JS/assets; LOCAL_DEV documents USB + preview +
  existing local `mobile:android:release`

## Migration / Rollout
`npm --prefix mobile ci` then rebuild native client or preview APK as needed.

## Follow-ups
None.
