# 0051 — Gemini extract and plan notes

- **Date (UTC)**: 2026-11-30
- **PR / Commit**: (this change)
- **Type**: feat
- **Affects**: frontend, mobile, docs

## Summary
YouTube place extraction now prefers Firebase AI Logic / Gemini Developer API
(`gemini-3.5-flash-lite`) for structured places + must-see notes, with heuristic
fallback. Review UI edits notes; saves use `place_notes.body` and
`itinerary_items.notes`. Day-route can optionally enrich empty stop notes via
`/api/ai/day-stop-notes` after the algorithmic plan.

## Why
Travel videos often say *why* a place matters; bare place names lose that
context. Free-tier Spark Gemini avoids Blaze prepaid while improving notes.

## How
- Server-only `GEMINI_API_KEY`; never client.
- `/api/youtube/extract` → Gemini JSON places+notes, else heuristics.
- Web + mobile review textarea; persist existing note fields.
- Soft-fail day-stop note enrichment after Plan day route.

## Migration / Rollout
Create AI Studio key; set local + App Hosting secret `GEMINI_API_KEY`. Works
without it (heuristic only). Free tier: RPM/RPD limits; prompts may train
Google products.

## Follow-ups
Deeper Gemini day-order assist (stacked if needed); App Check if moving to
client Firebase AI Logic SDK.
