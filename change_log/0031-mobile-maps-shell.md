# 0031 — Mobile Maps Shell

- **Date (UTC)**: 2026-11-28
- **PR / Commit**: TBD
- **Type**: feat
- **Affects**: mobile

## Summary
Adds a read-only native trip map shell: category pins, sequence polyline, and a
tappable stop list. Stub trip id `demo` supplies sample Tokyo pins until
WS-Trips wires real itinerary rows.

## Why
Web already ships an interactive trip map; mobile beta needs the same pins +
sequence surface on-device (parity gap P1).

## How
- `react-native-maps` (Expo SDK 58 / Expo Go) behind `src/lib/maps/nativeMap`
- Feature UI in `src/features/map` (`TripMapScreen`, `MapCanvas`, `SequenceList`)
- Standalone route `/map/[tripId]` until Trips owns trip tab chrome
- Category colors mirrored from web `MapComponent`

## Migration / Rollout
None for Expo Go. Production Android Google Maps needs
`androidGoogleMapsApiKey` on the `react-native-maps` config plugin (operator /
Release) — not committed here.

## Follow-ups
- Embed under `/trip/[id]` map tab when Trips merges
- Live itinerary props instead of stub
- Segment ETAs / clustering
