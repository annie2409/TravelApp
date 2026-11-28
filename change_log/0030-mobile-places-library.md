# 0030 — Mobile Places Library

- **Date (UTC)**: 2026-11-28
- **PR / Commit**: TBD
- **Type**: feat
- **Affects**: mobile

## Summary
Adds the Expo places library with list/search/add, per-place notes, and
Google Maps URL import — parity with web `supabasePlacesApi` / `/places`.

## Why
P1 mobile parity (TRA-4 / WS-Places): capture places once on-device before
trips and itinerary wiring.

## How
- `lib/api/places.ts` + `lib/placeParser.ts` mirror web Supabase RPCs / filters
- Screens: list + search, add (URL / manual), detail edit, notes CRUD
- Routes: `/places`, `/places/[id]`; home CTA for discovery
- No new native deps (avoids lockfile contention)

## Migration / Rollout
None. Uses existing Supabase places tables / `save_place` RPC and auth session.

## Follow-ups
- Trips: add-to-trip from a saved place
- Markdown note rendering (web F7.1 also pending)
