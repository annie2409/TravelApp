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
