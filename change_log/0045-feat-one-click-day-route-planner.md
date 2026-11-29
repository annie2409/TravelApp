# 0045 — feat: one-click day route planner

- **Date (UTC)**: 2026-11-29
- **PR / Commit**: (this PR)
- **Type**: feat
- **Affects**: frontend, mobile

## Summary

Adds **Plan day route** (PRODUCT_SPEC F3.5 MVP): reorders a day’s stops using travel times and opening hours, with trip default + per-day transport mode override and fallbacks. Pure TypeScript solver (no OR-Tools yet).

## Why

Segment travel chips existed, but there was no one-click optimal day order. Hours were display-only for planning.

## How

- `dayRoutePlanner` + matrix builder (Directions on web; haversine fallback / mobile).
- Web ListView + mobile ItineraryPanel apply via `reorder_itinerary` and time/mode updates.
- Jest coverage for hours, mode preference, determinism.

## Migration / Rollout

None. Uses existing Maps browser key; prefs in local/session storage.

## Follow-ups

OR-Tools / multi-day F3.6; Distance Matrix batching; persist transport prefs on `trips`.

## Architecture decisions

Client-side exhaustive ≤7 / NN+2-opt; hard hours in schedule simulation; mode cascade preferred → walking → shortest.

## Edge cases

Stops without coords left in place; infeasible hours surface warnings; Maps unavailable → estimates.

## Verification

`npm test -- --testPathPattern=dayRoutePlanner`; `npx tsc --noEmit`; `node mobile/scripts/verify-foundation.mjs`.

## Sources

[.agents/read/recent-changes.md](https://github.com/annie2409/TravelApp/blob/0f12f284e2ce078fe18e085c2ab66263e1bd9158/.agents/read/recent-changes.md) · [frontend/src/&#95;&#95;tests&#95;&#95;/dayRoutePlanner.test.ts](https://github.com/annie2409/TravelApp/blob/0f12f284e2ce078fe18e085c2ab66263e1bd9158/frontend/src/__tests__/dayRoutePlanner.test.ts) · [frontend/src/components/itinerary/ListView.tsx](https://github.com/annie2409/TravelApp/blob/0f12f284e2ce078fe18e085c2ab66263e1bd9158/frontend/src/components/itinerary/ListView.tsx)

<!-- merged-pr:30 -->
- **Merged at** 2026-11-29T00:27:33.000Z
- **Source** [PR #30](https://github.com/annie2409/TravelApp/pull/30) · [merge commit](https://github.com/annie2409/TravelApp/commit/0f12f284e2ce078fe18e085c2ab66263e1bd9158)
