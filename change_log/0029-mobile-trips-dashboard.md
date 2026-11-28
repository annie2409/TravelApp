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
