# 0103 — Remove mapped location counts

- **Date (UTC)** 2026-12-31
- **PR / Commit** `fix/remove-mapped-location-count`
- **Type** fix
- **Affects** frontend, mobile

## Summary

Remove location totals from the trip map header and day filters on mobile and web.

## Why

The count took up a line above the map and repeated information in the filters.

## How

Keep the map title, selected day, numbered stops, empty state and demo label. Day filters no longer count matching locations during rendering. Web tests exercise the filters and check that the location summary stays hidden.

## Migration / Rollout

Rebuild mobile and deploy the web client. No data or permission changes.
