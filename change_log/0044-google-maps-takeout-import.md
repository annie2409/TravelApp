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
