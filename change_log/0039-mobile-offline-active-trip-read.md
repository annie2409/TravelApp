# 0039 — Mobile offline active-trip read

- **Date (UTC)**: 2026-11-28
- **PR / Commit**: TBD
- **Type**: feat
- **Affects**: mobile

## Summary
Adds durable AsyncStorage cache of the active trip (itinerary + linked places)
for read-only offline use, with AppState foreground refresh. Mobile leads on
PRD F9.1 before web.

## Why
On-trip travelers need the plan without network. Web still lacks this; native
should ship first with a clear offline ownership tree.

## How
- `lib/cache` persists one active-trip snapshot (14-day TTL post-sync)
- `features/offline` syncs on open, falls back on failure, refreshes on AppState
- Workspace / itinerary / map read cache; chat/voting stay online-only
- Foundation asserts cover cache + AppState refresh wiring

## Migration / Rollout
None. First online open of a trip becomes the offline snapshot.

## Follow-ups
- F9.4 Now/Next widget
- F9.2 cached map tiles
- Optional web parity via the same snapshot shape

## Architecture decisions

One active-trip snapshot (not a full trip DB) keeps scope small and matches
“active trip” offline. AsyncStorage reused (already present) instead of adding
MMKV. Mutations disabled while serving cache.

## Edge cases

Expired/corrupt cache ignored. Unresolvable place ids skipped during sync.
Opening a different trip online replaces the previous active snapshot.

## Sources

[mobile/scripts/verify-foundation.mjs](https://github.com/annie2409/TravelApp/blob/fd1ff90cd49f3a3a6159567b8a470fc89d8d6689/mobile/scripts/verify-foundation.mjs) · [mobile/src/app/&#95;layout.tsx](https://github.com/annie2409/TravelApp/blob/fd1ff90cd49f3a3a6159567b8a470fc89d8d6689/mobile/src/app/_layout.tsx) · [mobile/src/features/itinerary/ItineraryPanel.tsx](https://github.com/annie2409/TravelApp/blob/fd1ff90cd49f3a3a6159567b8a470fc89d8d6689/mobile/src/features/itinerary/ItineraryPanel.tsx)

<!-- merged-pr:24 -->
- **Merged at** 2026-11-28T11:28:21.000Z
- **Source** [PR #24](https://github.com/annie2409/TravelApp/pull/24) · [merge commit](https://github.com/annie2409/TravelApp/commit/fd1ff90cd49f3a3a6159567b8a470fc89d8d6689)
