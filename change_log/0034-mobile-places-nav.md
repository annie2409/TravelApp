# 0034 — Mobile Places Nav

- **Date (UTC)**: 2026-11-28
- **PR / Commit**: TBD
- **Type**: feat
- **Affects**: mobile

## Summary
Adds Places entry points from the trips shell so `/places` is reachable after
auth lands on the dashboard (home CTA alone was not enough).

## Why
Places library (#15) and trips dashboard (#16) shipped separately; dashboard
had no link into `/places`, so the library was hard to discover.

## How
- Dashboard nav: sand “Places” control → `/places` (web nav accent parity)
- Trip workspace header: same Places link beside ← Trips
- Foundation asserts both screens push `/places`

## Migration / Rollout
None.

## Follow-ups
None for this slice.

## Architecture decisions
Reuse existing sand caption nav affordances; no new chrome or tab bar.

## Edge cases
Places screen already returns to `/dashboard` via ← Trips.
