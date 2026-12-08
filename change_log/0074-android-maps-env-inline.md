# 0074 — Android Maps env inline for MapView

- **Date (UTC)**: 2026-12-08
- **PR / Commit**: TBD
- **Type**: fix
- **Affects**: mobile

## Summary
Release builds still showed the Map API-key fallback after the key was
provisioned because the guard read `process.env[name]` dynamically. Expo only
inlines static `process.env.EXPO_PUBLIC_*` accesses into the JS bundle.

## Why
Pixel Map tab stayed on the degrade message despite a valid
`com.google.android.geo.API_KEY` in the APK manifest.

## How
- `readAndroidGoogleMapsApiKey` uses a static
  `process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY` read on the production path
- Tests still pass an override env map
- Operator: SM `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` must be set; rebuild release

## Migration / Rollout
Rebuild/reinstall the Android APK after `env:pull` so Metro embeds the key.

## Follow-ups
Prefer a browser-restricted Maps key for web; keep Android package/SHA1
restrictions for store builds.
