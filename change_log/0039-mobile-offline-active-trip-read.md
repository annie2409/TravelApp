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
