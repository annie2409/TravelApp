# 0094 — Whole-trip Google Calendar export

- **Date (UTC)**: 2026-12-30
- **PR / Commit**: Pending
- **Type**: feat
- **Affects**: frontend

## Summary
Travelers can download one .ics file from the web itinerary and import it into Google Calendar. The file includes separate events for activities and travel between timed stops.

## Why
Single-activity links required repeated saves and left transportation out.

## How
The browser reuses activity dates, time zones and overnight rules. Travel starts at the previous activity's end and uses the loaded route duration up to the next start. When no estimate is available, the export reports how many legs use the whole gap. Overlaps, untimed stops and separate days do not generate connecting events.

## Migration / Rollout
None. Export is a snapshot and requires no calendar permissions.
