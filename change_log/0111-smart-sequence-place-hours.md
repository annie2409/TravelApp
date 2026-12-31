# 0111 — Check Google opening hours in Smart sequence

- **Date (UTC)** 2026-12-31
- **PR / Commit** Pending
- **Type** feat
- **Affects** frontend, mobile, backend, infra

## Summary
Smart sequence on web and mobile checks hours for activities with a saved Google place ID and a visit date. The traveler’s saved hours take precedence. Google Maps directions links use the destination ID.

## Why
A closed venue can invalidate a stop order. The saved ID lets the planner check current schedules without retaining Google opening hours in trips or offline snapshots.

## How
Each action sends eligible IDs once to the authenticated hours route. The planner uses special hours for upcoming visits and regular hours for later dates. Closed days stay unchanged. Missing hours and lookup limits are reported. Two venues with different IDs at the same coordinates keep their own hours.

The database checks trip membership and eligible IDs and caps requests at 24 places per action, 60 per user per day and 900 across the app per Pacific calendar month. Only usage counts are retained.

## Migration / Rollout
Apply the place hours usage migration before deploying the route. Firebase App Hosting uses its compute identity and the Places API (New) configuration described in [infrastructure](../docs/INFRA.md). Existing activities with Google IDs work without editing.
