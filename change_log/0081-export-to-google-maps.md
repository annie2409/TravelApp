# 0081 — Export to Google Maps and Google My Maps (.kml)

- **Date (UTC)**: 2026-12-12
- **PR / Commit**: `cursor/export-to-google-maps`
- **Type**: feat
- **Affects**: frontend | mobile

## Summary

Replaced the itinerary `Export .ics` button with **Export to Google Maps** across Web (`frontend/`) and Mobile (`mobile/`). Travelers can open turn-by-turn multi-stop Google Maps routes (including per-day routes and >10-stop connected legs) or export a standards-compliant Google My Maps `.kml` file with Day folders and unlimited pins.

## Why

Travelers wanted direct one-tap handoff of planned trip stops into Google Maps and Google My Maps rather than downloading `.ics` calendar files from the itinerary toolbar.

## How

- Added cross-platform `googleMapsExport.ts` (`frontend/src/lib/googleMapsExport.ts` and `mobile/src/lib/googleMapsExport.ts`) for Google Maps `search/?api=1` (1 stop + `query_place_id`), `dir/?api=1` (2–10 stops with `origin_place_id`, `destination_place_id`, `waypoint_place_ids`, and transit-waypoint safety), overlapping <=10-stop route leg chunking, per-day route grouping, and XML-escaped KML 2.2 (`lng,lat,0` `<Point>` + `<address>` fallback) generation.
- Built 3-tier Light & Dark semantic `GoogleMapsExportModal` components on Web (`frontend/src/components/itinerary/GoogleMapsExportModal.tsx`) and Mobile (`mobile/src/features/itinerary/GoogleMapsExportModal.tsx`), wired into both `ItineraryPanel`s and `/dev/calendar-preview`, with friendly empty states when no activities have locations yet.
- Removed obsolete `ics.ts` helpers and added Jest, Node strip-types parity, and Playwright E2E coverage (`googleMapsExport.test.ts`, `GoogleMapsExportModal.test.tsx`, `test-google-maps-export.mjs`, `google-maps-export.browser.ts`).

## Migration / Rollout

None. Client-only web and mobile UI/export update.
