# 0109 — Smart sequence on trip maps

- **Date (UTC)** 2026-12-31
- **PR / Commit** Pending
- **Type** feat
- **Affects** frontend, mobile

## Summary
Smart sequence reorders mapped stops in one action on web and mobile. Select a day or arrange each day independently. Undo restores the previous order.

## Why
Travelers can reduce backtracking around opening hours while keeping their appointments and transport choices.

## How
The day planner checks full visits against saved weekly hours and fixed start times. Web also uses Google Places and Directions where available. Mobile and fallback routes estimate travel by distance and mode. The action reports missing hours, estimates and days it could not fit.

Travel uses the departing stop’s mode, then the day or trip preference, then Driving. Both clients explicitly insert null for an unset mode. Existing Walking values stay intact.

The map preserves unmapped slots, rechecks the affected orders and uses the existing member-only reorder operation. Shared previews, demo pins and offline snapshots stay read-only.

## Migration / Rollout
No migration or new keys. Tests cover mixed modes, date and hours boundaries, appointment conflicts, failed saves, concurrent ordering, map numbering, reload and Undo.
