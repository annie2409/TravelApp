# 0113 — Plan stays, transfers and reusable trips

- **Date (UTC)** 2026-12-31
- **PR / Commit** Pending
- **Type** feat
- **Affects** backend, frontend, mobile

## Summary
Explore days from Overview, open one on the map or show a map beside the itinerary on desktop. Set visit lengths and exact transfers, save a stop privately, copy an itinerary or export a day-by-day handbook. Mobile also supports duplicating a visit.

## Why
Travelers need to see how much of a day is spent at places and in transit. A flight or train on a timetable can take very different time from a road estimate.

## How
1. Show routes, stay and travel totals, and flag missing times.
2. Derive local end times from duration presets or a custom stay, including overnight visits.
3. Tie manual travel times to the ordered pair of stops. Respect the pair when planning, exporting and previewing a shared link.
4. Reuse private saved places and keep existing trip features accessible.
5. Copy all stops atomically with fresh IDs. Link-only readers never receive budgets. Render the same offline handbook for browser printing and native PDF sharing.

## Migration / Rollout
Apply `20261231140000_itinerary_planning.sql` before the client rollout. Expo Print requires a new native build. Previous clients can continue using existing trips and share links.
