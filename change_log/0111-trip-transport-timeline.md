# 0111 — Trip transport settings and itinerary timelines

- **Date (UTC)** 2026-12-31
- **PR / Commit** Pending
- **Type** feat
- **Affects** backend, frontend, mobile

## Summary
Set the default transport in Trip settings. Web and mobile itineraries show numbered stops with travel time and mode between them. Select the travel row to change just that leg or return to the trip default.

## Why
A selector beside Plan route made its scope unclear. Travelers need to see how they get to the next stop and whether there’s enough time.

## How
Trip members share one default across days and devices. A saved mode on the departing activity takes precedence during planning, sequencing and export. Replanning leaves inherited modes unset. The timeline flags overlaps, uses route or distance estimates where possible and labels gaps when only the schedule is known.

## Migration / Rollout
Apply `20261231120000_trip_transport_mode.sql` before releasing clients. The default is Driving. Existing explicit modes are preserved. Older device-local day preferences stay on the device and are no longer used. The private trip channel signals settings changes.
