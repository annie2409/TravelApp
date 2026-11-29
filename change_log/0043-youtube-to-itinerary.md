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
