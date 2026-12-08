# 0072 — Android Maps API key guard

- **Date (UTC)**: 2026-12-08
- **PR / Commit**: TBD
- **Type**: fix
- **Affects**: mobile

## Summary
Standalone Android builds crashed when the trip Map tab mounted
`react-native-maps` without `com.google.android.geo.API_KEY` in the
manifest. MapCanvas now skips native MapView until
`EXPO_PUBLIC_GOOGLE_MAPS_API_KEY` is configured, and release/prebuild
wiring injects the key when present.

## Why
Pixel logcat showed `IllegalStateException: API key not found` from
`com.rnmaps.maps.MapView` — a process-killing native crash on Map tab.

## How
- `canMountNativeMapView` / `androidMapsKey` guard in MapCanvas
- `app.config.js` passes `androidGoogleMapsApiKey` to the maps plugin
- `ensure-android-maps-api-key.mjs` + release script sync local manifest
- env-pull maps SM `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` → mobile env
- Unit tests for the guard helper

## Migration / Rollout
Optional: set `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` in Secret Manager and
`npm run env:pull` so release APKs can show a live map. Empty key →
graceful fallback (no crash).

## Follow-ups
Operator: create/populate the Maps API key secret for full map tiles.
