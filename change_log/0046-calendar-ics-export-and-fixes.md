# 0046 — Calendar ICS export and interactivity fixes

- **Date (UTC)**: 2026-11-29
- **PR / Commit**: https://github.com/annie2409/TravelApp/pull/31
- **Type**: feat / fix
- **Affects**: frontend | mobile

## Summary

Ships F10.1 ICS export for trip itineraries on web and mobile, and fixes calendar
interactivity gaps on the existing FullCalendar view plus a mobile day schedule.

## Why

PRODUCT_SPEC marks ICS export as MVP MUST, and empty itineraries could not use
calendar slot-add. Mobile had list-only itinerary with no calendar parity.

## Architecture decisions

Web keeps FullCalendar; mobile adds a lightweight day-strip schedule (no new
native calendar dependency). ICS is generated client-side; Google Calendar sync
is via `.ics` import, not Calendar API OAuth.

## Edge cases

Drag/resize failures revert via FullCalendar `info.revert()`. Trip start dates
parse as local midnight. Mobile share sheet currently sends ICS text (not a
file attachment). Dev-only `/dev/calendar-preview` for unsigned local checks.

## Migration / Rollout

None.

## Follow-ups

Optional: `expo-file-system` + `expo-sharing` for a real `.ics` attachment on iOS.

## Sources

[.agents/read/recent-changes.md](https://github.com/annie2409/TravelApp/blob/558ecca3dc6325c12461c86f72027fefd04f9f64/.agents/read/recent-changes.md) · [frontend/src/&#95;&#95;tests&#95;&#95;/CalendarView.test.tsx](https://github.com/annie2409/TravelApp/blob/558ecca3dc6325c12461c86f72027fefd04f9f64/frontend/src/__tests__/CalendarView.test.tsx) · [frontend/src/&#95;&#95;tests&#95;&#95;/ics.test.ts](https://github.com/annie2409/TravelApp/blob/558ecca3dc6325c12461c86f72027fefd04f9f64/frontend/src/__tests__/ics.test.ts)

<!-- merged-pr:31 -->
- **Merged at** 2026-11-29T00:41:48.000Z
- **Source** [PR #31](https://github.com/annie2409/TravelApp/pull/31) · [merge commit](https://github.com/annie2409/TravelApp/commit/558ecca3dc6325c12461c86f72027fefd04f9f64)
