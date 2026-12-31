# 0102 — Date mobile itinerary list headings

- **Date (UTC)** 2026-12-31
- **PR / Commit** Pending
- **Type** fix
- **Affects** mobile

## Summary
Each dated itinerary list section shows the day number followed by its date.

## Why
Travelers can match activities to dates without switching to the calendar.

## How
Use the trip start and the original day index. Calendar arithmetic avoids shifts across device time zones. Missing or invalid dates keep the day number alone. Tests cover month and year boundaries and leap day.

## Migration / Rollout
No migration. The Android build launched on a Pixel 6.
