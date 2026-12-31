# 0104 — Import Google Maps places from a trip

- **Date (UTC)** 2026-12-31
- **PR / Commit** Pending
- **Type** feat
- **Affects** mobile, frontend

## Summary
Saved for this trip accepts Google Maps place links and selected pins from public My Maps collections. Each saved place also appears in My Saved Places.

## Why
Travelers can collect places while planning without switching to their library and then searching for the places again.

## How
The trip opens the existing import form with both private destinations fixed. The importer recovers duplicate library rows using the existing deduplication key. One membership upsert links the selected places. If that write fails, retry uses the saved IDs. Removing a place from the trip preserves the library entry. Planning remains a separate action.

## Migration / Rollout
No database migration. Existing ownership rules apply. Tests cover list selection, repeated imports, partial failures and retry.
