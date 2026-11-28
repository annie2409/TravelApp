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

## Architecture decisions

Chose &#96;react-native-maps&#96; (Expo Go–compatible) over &#96;expo-maps&#96;. Screens import maps only via &#96;lib/maps/nativeMap&#96; (Architecture §4.2). Standalone &#96;/map/&#91;tripId&#93;&#96; — does not touch auth/places/chat/trips feature trees. Rebased onto &#96;main&#96; after &#35;14/&#35;16/&#35;15; kept Release/Trips/Places foundation asserts and appended maps asserts.

## Edge cases

Web platform shows a non-map fallback. Explicit empty itinerary array → empty map; omitted items / &#96;demo&#96; → stub Tokyo sequence. Production Android Google Maps API key is a follow-up (plugin present; key not committed).

## Sources

[.agents/read/recent-changes.md](https://github.com/annie2409/TravelApp/blob/e78aae47390c9a29b35f00ef4eabd817a3874f92/.agents/read/recent-changes.md) · [mobile/app.json](https://github.com/annie2409/TravelApp/blob/e78aae47390c9a29b35f00ef4eabd817a3874f92/mobile/app.json) · [mobile/package-lock.json](https://github.com/annie2409/TravelApp/blob/e78aae47390c9a29b35f00ef4eabd817a3874f92/mobile/package-lock.json)

<!-- merged-pr:17 -->
- **Merged at** 2026-11-28T10:45:33.000Z
- **Source** [PR #17](https://github.com/annie2409/TravelApp/pull/17) · [merge commit](https://github.com/annie2409/TravelApp/commit/e78aae47390c9a29b35f00ef4eabd817a3874f92)
