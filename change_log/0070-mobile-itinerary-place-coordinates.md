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
- Validates that latitude and longitude are entered as a pair.
- Auto-fills coordinates, place IDs and titles from pasted Google Maps links
  when possible. A new link overwrites or clears earlier auto-filled values;
  manually entered values are kept.
- Preserves existing metadata when editing an item, and tolerates malformed
  URL escapes in pasted links.
- Added executable tests for the coordinate/place metadata normalizer.

## Migration / Rollout
None. Existing activities retain their current metadata.

## Follow-ups
- Add a native place search picker when the mobile Google Places strategy is
  finalized.
