# 0070 — Mobile itinerary place coordinates

- **Date (UTC)**: 2026-12-07
- **PR / Commit**: TBD
- **Type**: feat
- **Affects**: mobile

## Summary
Mobile itinerary activity forms now preserve location metadata needed by maps
and day-route planning: latitude, longitude, and Google Place IDs.

## Why
The parity audit found that mobile-created stops could have plain location text
but no coordinates, leaving map pins and route planning empty for those stops.

## How
- Added optional latitude, longitude, and Google Place ID fields.
- Auto-fills coordinates or place IDs from pasted Google Maps links when
  possible.
- Added executable tests for the coordinate/place metadata normalizer.

## Migration / Rollout
None. Existing activities retain their current metadata.

## Follow-ups
- Add a native place search picker when the mobile Google Places strategy is
  finalized.
