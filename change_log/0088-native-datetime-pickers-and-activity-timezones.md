# 0088 — Native mobile date/time pickers, location-aware timezones, and Google Calendar export

- **Date (UTC)**: 2026-12-13
- **PR / Commit**: `cursor/datetime-picker-timezone-bc58`
- **Type**: feat
- **Affects**: all

## Summary

Replaced plain-text mobile date/time fields with native `@react-native-community/datetimepicker` controls across Add/Edit Activity, Create/Edit Trip, and Place opening-hour overrides. Added offline location-aware IANA timezone resolution (`@photostructure/tz-lookup` + place-text fallback), device/browser fallback, manual IANA override controls, and timezone-accurate Google Calendar export links across `packages/shared/`, `frontend/`, and `mobile/`.

## Why

Typing `YYYY-MM-DD` and `HH:mm` strings on mobile was error-prone, and activities lacked explicit timezone modeling—causing cross-timezone trips (e.g., planning Tokyo stops from Sydney) to lose local wall-clock intent when viewing or exporting events to Google Calendar.

## How

- Added canonical `activityTimeZone.ts` and `googleCalendar.ts` in `packages/shared/` mirrored 1:1 into `frontend/src/lib/` and `mobile/src/lib/` (keeping App Hosting and Expo bundles self-contained).
- Built mobile `DateTimeField` (`src/lib/datetime/nativePicker.tsx` + `wallClock.ts`) with iOS inline/spinner pickers and Android Material dialogs styled via Light/Dark semantic tokens.
- Added `ActivityTimeZoneControl` (web) and `TimeZoneSelector` (mobile) showing `Location auto`, `Device default`, or `Manual override` with searchable IANA override and reset-to-auto, preserving local wall-clock times when locations change.
- Wired `buildGoogleCalendarEventUrl` (`calendar.google.com/calendar/render?action=TEMPLATE&dates=...&ctz=...`) into web and mobile itinerary cards and detail views.

## Migration / Rollout

Optional `supabase/migrations/20261213120000_activity_timezones.sql` adds `"timeZone"` and `"timeZoneManual"` to `itinerary_items`. Web and mobile API clients automatically fall back on `PGRST204` before migration push, caching overrides locally without breaking live Supabase writes.
