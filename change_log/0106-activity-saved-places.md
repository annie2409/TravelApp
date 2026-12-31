# 0106 — Choose saved places in Add Activity

- **Date (UTC)** 2026-12-31
- **PR / Commit** Pending
- **Type** feat
- **Affects** frontend and mobile

## Summary
Add Activity now lets travelers search Saved for this trip or My Places by name, address or category. Choosing a place fills an editable draft. Manual entry remains available.

## Why
Travelers planning a specific day or time can use a place they already saved without leaving the itinerary, importing it into the trip or typing the address again.

## How
The picker reuses the private library and trip membership reads from Saved. It loads only when opened. The picker and Plan share the same mapping for the name, address, coordinates, provider ID and activity category. Selecting another place replaces the previous pin while keeping a custom title, schedule, budget and activity notes. Private notes, tags and memberships stay in the library. Only confirming Add Activity writes to the itinerary.

## Migration / Rollout
No schema changes or new dependencies.
