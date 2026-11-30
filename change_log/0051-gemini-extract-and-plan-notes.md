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

## Architecture decisions

Server-only &#96;GEMINI&#95;API&#95;KEY&#96; via Gemini Developer API REST from Next route handlers (same App Hosting runtime as YouTube extract). No client Firebase AI Logic SDK / no App Check required for this path. Algorithmic &#96;planDayRoute&#96; remains source of truth for order/times. See Architecture.md §3. Keeps &#35;37’s live &#96;YOUTUBE&#95;DATA&#95;API&#95;KEY&#96; runti…

## Edge cases

Missing &#96;GEMINI&#95;API&#95;KEY&#96;, 429 rate limits, empty/malformed model JSON → heuristic extract or empty day notes. oEmbed-only videos (no description) still rely on title heuristics.

## Sources

[Architecture.md](https://github.com/annie2409/TravelApp/blob/b6cb4e7b6224af792e3f89de6d05a5dbd3ac60c4/Architecture.md) · [CI&#95;CD.md](https://github.com/annie2409/TravelApp/blob/b6cb4e7b6224af792e3f89de6d05a5dbd3ac60c4/CI_CD.md) · [frontend/.env.example](https://github.com/annie2409/TravelApp/blob/b6cb4e7b6224af792e3f89de6d05a5dbd3ac60c4/frontend/.env.example)

<!-- merged-pr:36 -->
- **Merged at** 2026-11-30T12:38:28.000Z
- **Source** [PR #36](https://github.com/annie2409/TravelApp/pull/36) · [merge commit](https://github.com/annie2409/TravelApp/commit/b6cb4e7b6224af792e3f89de6d05a5dbd3ac60c4)
