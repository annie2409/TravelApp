# 0029 — Mobile Trips Dashboard

- **Date (UTC)**: 2026-11-28
- **PR / Commit**: TBD
- **Type**: feat
- **Affects**: mobile

## Summary
Adds the mobile trips loop: dashboard (list / create / join), trip workspace
shell at `/trip/[id]` with itinerary CRUD + reorder, and invite deep link
`wandersync://join/:code` mirroring web `supabaseTripsApi` / itinerary APIs.

## Why
P0 after auth — users need the same trip + itinerary surface as web before
maps, chat, and places slices can attach.

## How
- `mobile/src/lib/api/{trips,itinerary,profile,result}.ts` — Supabase parity
- `features/trips` dashboard, create/join sheets, workspace tab chrome
- `features/itinerary` list / add / edit / delete / reorder via RPC
- Routes: `/dashboard`, `/trip/[id]`, `/join/[code]`; auth gate allows join
- Pending invite stashed in AsyncStorage across login

## Migration / Rollout
None beyond existing Supabase project + mobile `.env`. Map / voting / chat
tabs are placeholders for parallel workstreams.

## Follow-ups
- Native map, chat, voting owners
- Drag-and-drop reorder polish

## Architecture decisions

API clients live under &#96;mobile/src/lib/api/&#96; and call the same Supabase tables/RPCs as web (&#96;create&#95;trip&#96;, &#96;join&#95;trip&#96;, &#96;reorder&#95;itinerary&#96;) Reorder uses Up/Down buttons (no new native drag dependency / lockfile churn) Auth gate allows unauthenticated &#96;/join/&#91;code&#93;&#96;; pending invite stashed in AsyncStorage across login Map / voting / chat…

## Edge cases

Invalid invite → error state with link back to dashboard Unauthenticated join → stash code, redirect to login, resume on dashboard hydrate Delete trip restricted to owner (server RLS + UI)

## Sources

[mobile/scripts/verify-foundation.mjs](https://github.com/annie2409/TravelApp/blob/821767ddcf997d452a0b7f3fe7dd2748bb17d549/mobile/scripts/verify-foundation.mjs) · [mobile/src/app/&#95;layout.tsx](https://github.com/annie2409/TravelApp/blob/821767ddcf997d452a0b7f3fe7dd2748bb17d549/mobile/src/app/_layout.tsx) · [mobile/src/app/dashboard.tsx](https://github.com/annie2409/TravelApp/blob/821767ddcf997d452a0b7f3fe7dd2748bb17d549/mobile/src/app/dashboard.tsx)

<!-- merged-pr:16 -->
- **Merged at** 2026-11-28T10:33:24.000Z
- **Source** [PR #16](https://github.com/annie2409/TravelApp/pull/16) · [merge commit](https://github.com/annie2409/TravelApp/commit/821767ddcf997d452a0b7f3fe7dd2748bb17d549)
