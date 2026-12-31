# 0114 — Plan trips in one calendar

- **Date (UTC)** 2026-12-31
- **PR / Commit** Pending
- **Type** feat
- **Affects** frontend, mobile

## Summary
Calendar is the itinerary on web and mobile. Export is in the upper right beside the activity controls on web and the date strip on mobile. The menu still offers Google Maps, calendar files and the trip handbook.

## Why
Switching views hid transport controls and route planning. One calendar makes those actions available as travelers choose dates and adjust stops.

## How
The web time grid and agenda share the selected day, category filter and itinerary data. Travelers can drag or resize calendar events, then use the stop cards to reorder visits, set travel modes, save favorites, mark completion, comment, duplicate or edit. Overview and the optional desktop map remain available. The agenda follows saved route order even when a timed appointment appears earlier on the clock.

Mobile combines the date strip and stop counts with the full timeline, including reminders, route planning, comments, pull to refresh and offline reading. Undated trips keep numbered days.

Calendar route planning checks saved hours first and uses the existing authenticated, limited lookup only when planning. It flags visits that cannot fit opening hours before applying changes. Smart sequence on the map still preserves appointments.

## Migration / Rollout
No database or configuration changes. Existing activities, transport choices and offline data remain usable.
