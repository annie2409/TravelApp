# 0043 — YouTube → itinerary MVP

- **Date (UTC)**: 2026-11-29
- **PR / Commit**: (this change)
- **Type**: feat
- **Affects**: frontend, mobile, supabase

## Summary
Users can paste a YouTube watch / youtu.be / Shorts URL, review extracted
locations, save them into multiple place lists (default **Want to go**), and
seed an existing or new trip itinerary.

## Why
Inspiration import from travel videos was missing. The Place Library was a
single flat list (tags only). PRODUCT_SPEC-adjacent to Maps list import.

## How
- Schema: `place_lists`, `place_list_items`, RLS, `ensure_want_to_go_list`.
- `POST /api/youtube/extract` (auth JWT) + heuristic candidates; Data API key
  optional, oEmbed fallback.
- Web + mobile Places UI: YouTube modal → lists / trip / new trip.
- Env: `YOUTUBE_DATA_API_KEY` (server), `EXPO_PUBLIC_WEB_ORIGIN` (mobile).

## Migration / Rollout
Apply `20261129090000_place_lists.sql`. Create Firebase secret
`YOUTUBE_DATA_API_KEY` after enabling YouTube Data API v3 (optional).

## Follow-ups
Caption/transcript extraction; Places Text geocoding of candidates.

## Architecture decisions

See changed files [Architecture.md](https://github.com/annie2409/TravelApp/blob/4bb4a4d75368833b1fb608bb44f15f80eb936c3c/Architecture.md).

## Edge cases

See changed files [frontend/src/&#95;&#95;tests&#95;&#95;/youtube.test.ts](https://github.com/annie2409/TravelApp/blob/4bb4a4d75368833b1fb608bb44f15f80eb936c3c/frontend/src/__tests__/youtube.test.ts) · [supabase/tests/place&#95;lists.sql](https://github.com/annie2409/TravelApp/blob/4bb4a4d75368833b1fb608bb44f15f80eb936c3c/supabase/tests/place_lists.sql).

## Sources

[.agents/read/recent-changes.md](https://github.com/annie2409/TravelApp/blob/4bb4a4d75368833b1fb608bb44f15f80eb936c3c/.agents/read/recent-changes.md) · [Architecture.md](https://github.com/annie2409/TravelApp/blob/4bb4a4d75368833b1fb608bb44f15f80eb936c3c/Architecture.md) · [CI&#95;CD.md](https://github.com/annie2409/TravelApp/blob/4bb4a4d75368833b1fb608bb44f15f80eb936c3c/CI_CD.md)

<!-- merged-pr:28 -->
- **Merged at** 2026-11-29T00:12:15.000Z
- **Source** [PR #28](https://github.com/annie2409/TravelApp/pull/28) · [merge commit](https://github.com/annie2409/TravelApp/commit/4bb4a4d75368833b1fb608bb44f15f80eb936c3c)
