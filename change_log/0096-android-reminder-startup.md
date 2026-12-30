# 0096 — Preserve the Android reminder database constructor

- **Date (UTC)** 2026-12-30
- **PR / Commit** Pending
- **Type** fix
- **Affects** mobile

## Summary
Keep the WorkManager database constructor available in optimized Android releases.

## Why
The reminder APK crashed on a Pixel 6 before the app opened. Room creates WorkDatabase_Impl by reflection. The R8 removal report showed its public constructor was missing even though the class name survived.

## How
An Expo config plugin adds a targeted constructor rule to the generated Android project. The mobile test runs the plugin twice to verify that prebuild keeps existing rules and adds only one copy.

## Migration / Rollout
Rebuild the Android binary and install it over the existing version. No data reset or database migration is needed.
