# 0044 — Google Maps Takeout / list import (F1.1–F1.4)

- **Date (UTC)**: 2026-11-29
- **PR / Commit**: (this change)
- **Type**: feat
- **Affects**: frontend, mobile

## Summary
Adds batch Google Maps data import into the Place Library on web and
mobile: Takeout `Saved Places.json`, KML/CSV uploads, and public My Maps
`mid=` URLs (server fetches KML). Extends F1.3 single-URL paste already
shipped in Slice 1.

## Why
PRODUCT_SPEC F1.1–F1.2 are MVP MUST items for closing the capture-to-plan
gap. Users already save places in Google Maps; Takeout/KML is the
ToS-friendly path (no Saved Places scraping).

## How
- Shared parsers (`mapsImport.ts`) for GeoJSON Takeout, KML placemarks,
  CSV exports, and newline URL lists.
- `placesApi.importBatch` saves with partial-failure tolerance; duplicates
  (`dedupeKey` / 23505) count as skipped.
- Web/mobile `MapsImportModal` with review UI; Places chrome gains
  **Import Maps**.
- `POST /api/maps/import-list` (auth) fetches public My Maps KML only;
  Saved list share links get an explicit Takeout/KML guidance error.

## Migration / Rollout
No schema changes. Mobile My Maps URL path needs `EXPO_PUBLIC_WEB_ORIGIN`
pointing at the staging web host (same as other web API bridges). No new
GCP secrets.

## Follow-ups
- Optional: after place_lists lands, offer list destinations.
- F1.5 plain-text fuzzy Places API resolve; GPX parser.

## Architecture decisions

Undocumented in the PR.

## Edge cases

See changed files [frontend/src/&#95;&#95;tests&#95;&#95;/mapsImport.test.ts](https://github.com/annie2409/TravelApp/blob/1565afe3e5a1d71bcddb324d487931e1a3dbac89/frontend/src/__tests__/mapsImport.test.ts).

## Sources

[.agents/read/recent-changes.md](https://github.com/annie2409/TravelApp/blob/1565afe3e5a1d71bcddb324d487931e1a3dbac89/.agents/read/recent-changes.md) · [frontend/src/&#95;&#95;tests&#95;&#95;/mapsImport.test.ts](https://github.com/annie2409/TravelApp/blob/1565afe3e5a1d71bcddb324d487931e1a3dbac89/frontend/src/__tests__/mapsImport.test.ts) · [frontend/src/app/api/maps/import-list/route.ts](https://github.com/annie2409/TravelApp/blob/1565afe3e5a1d71bcddb324d487931e1a3dbac89/frontend/src/app/api/maps/import-list/route.ts)

<!-- merged-pr:29 -->
- **Merged at** 2026-11-29T00:21:14.000Z
- **Source** [PR #29](https://github.com/annie2409/TravelApp/pull/29) · [merge commit](https://github.com/annie2409/TravelApp/commit/1565afe3e5a1d71bcddb324d487931e1a3dbac89)
