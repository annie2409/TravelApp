# 0082 — Default blank activity name to location name

- **Date (UTC)**: 2026-12-12
- **PR / Commit**: `cursor/activity-name-location-fallback`
- **Type**: feat
- **Affects**: frontend | mobile

## Summary

Adding or editing an activity (and suggesting a place) across Web (`frontend/`) and Mobile (`mobile/`) no longer blocks submission when Activity Name is left blank or cleared while a Location is provided. Instead, the activity title automatically defaults to the structured place name or concise primary location name, while still requiring at least an activity name or a location when both are empty.

## Why

Previously, `Title *` carried HTML `required` validation on web and hard `Title is required` checks on both web and mobile whenever coordinates were already resolved or background geocoding returned no match, forcing redundant manual typing when adding a stop by location.

## How

- Added shared `extractPrimaryLocationName` and `resolveActivityTitle` helpers in `frontend/src/lib/placeParser.ts` and `mobile/src/lib/placeParser.ts` (preferring structured `selectedPlace.name` / resolved Google Maps link names when unedited, or extracting the primary location segment while keeping street-number prefixes like `123, Main St` -> `123 Main St`).
- Updated Web `AddItemModal.tsx`, `EditItemModal.tsx`, `VotingPanel.tsx`, and `supabaseApi.ts`, plus Mobile `ItemFormModal.tsx`, `activityForm.ts`, `TextField.tsx` (`hint` support), `VotingPanel.tsx`, and `lib/api/itinerary.ts` with 3-tier token labels (`Optional with location`) and accessible alerts when both fields are empty.
- Added Jest unit tests, cross-platform mobile parity & submission tests (`test-activity-name-fallback.mjs`), and Playwright E2E coverage (`activity-name-fallback.browser.ts`).

## Migration / Rollout

None. Database constraint `length(trim(title)) > 0` remains satisfied via client and API-layer fallback.
