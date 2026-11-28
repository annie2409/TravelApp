# 0036 — Mobile trip map tab

- **Date (UTC)**: 2026-11-28
- **PR / Commit**: TBD
- **Type**: feat
- **Affects**: mobile

## Summary
Wires the native maps shell into the trip workspace Map tab. Pins come from
trip itinerary rows; missing coords are filled from the places library when
`placeId` is set. `/map/demo` stays available for the stub sequence.

## Why
Maps (#17) and trips (#16) landed separately; collab (#18) temporarily routed
Map to `/map/[tripId]`. Users need the map inside the trip workspace tab with
real itinerary pins.

## How
- `TripMapPanel` + `useTripMapItems` load itinerary via existing APIs
- `lib/maps/fromTripData` maps itinerary → candidates and enriches places
- `TripMapScreen` supports `embedded` mode inside workspace chrome
- Foundation asserts cover Map tab ready + panel helpers

## Migration / Rollout
None. Rows without lat/lng (and without a resolvable place) stay off the map.

## Follow-ups
- Capture lat/lng when adding itinerary stops on mobile
- Segment ETAs / clustering

## Architecture decisions

Embedded &#96;TripMapScreen&#96; mode avoids nested &#96;Screen&#96;/SafeArea inside workspace chrome. Pin loading lives in &#96;useTripMapItems&#96; so the workspace tab and standalone route share one path. Explicit empty itinerary → empty map (no stub) for real trip ids.

## Edge cases

Itinerary rows without coords and without a resolvable place stay off the map. Individual place lookup failures are skipped so one bad id does not blank the map.

## Sources

[.agents/read/recent-changes.md](https://github.com/annie2409/TravelApp/blob/2f6f149f6a908b7085c4cf021ef2f8487c881960/.agents/read/recent-changes.md) · [mobile/scripts/verify-foundation.mjs](https://github.com/annie2409/TravelApp/blob/2f6f149f6a908b7085c4cf021ef2f8487c881960/mobile/scripts/verify-foundation.mjs) · [mobile/src/app/map/&#91;tripId&#93;.tsx](https://github.com/annie2409/TravelApp/blob/2f6f149f6a908b7085c4cf021ef2f8487c881960/mobile/src/app/map/%5BtripId%5D.tsx)

<!-- merged-pr:20 -->
- **Merged at** 2026-11-28T11:10:27.000Z
- **Source** [PR #20](https://github.com/annie2409/TravelApp/pull/20) · [merge commit](https://github.com/annie2409/TravelApp/commit/2f6f149f6a908b7085c4cf021ef2f8487c881960)
