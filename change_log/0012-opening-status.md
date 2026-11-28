# 0012 — Correct place opening status

- **Date (UTC)**: 2026-11-17
- **PR / Commit**: Pending
- **Type**: fix
- **Affects**: frontend

## Summary
Activity creation, editing, and place details now request the timezone offset required by Google's opening-status calculation. Missing status is displayed as “Current status unavailable” instead of incorrectly showing “Closed”.

## Why
Google's isOpen() can return undefined when required data is missing. Boolean coercion previously converted that unknown result into a false closed status.

## How
Request utc_offset_minutes alongside opening_hours, preserve the optional boolean from isOpen(), and render a shared badge that distinguishes open, closed, and unknown. Integration tests cover all three states in both activity forms and verify the required fields are requested.

## Migration / Rollout
No database or environment changes. Deploy the frontend. Status describes now, rather than a future activity's scheduled time.
