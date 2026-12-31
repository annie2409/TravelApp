# 0098 — Group trip settings and exports and align phone controls

- **Date (UTC)** 2026-12-31
- **PR / Commit** `fix/mobile-trip-controls`
- **Type** feat
- **Affects** frontend, mobile

## Summary

Trip settings gathers date editing, invitations, sharing and mobile trip reminders. Export groups calendar and map actions. List and Calendar stay visible alongside Export.

## Why

Separate export controls touched the view switch, and different insets made the controls difficult to scan. On narrow screens, secondary actions pushed trip content down or covered nearby targets.

## How

- Keep pending requests on the settings button. Preserve offline restrictions and wait for iOS sheets to dismiss before presenting the next one.
- Use the existing trip data and calendar permissions flow. Calendar selection scrolls within the export sheet. Activity actions stay specific to each stop.
- Align headers, forms, navigation and action groups across the dashboard, saved places, account, collaboration and itinerary screens. Use a category picker on narrow web layouts and place the selected stop below the map.
- Exercise small-screen control spacing, dialog dismissal, keyboard focus and the existing calendar, sharing and map journeys.

## Migration / Rollout

No database or permission changes. Rebuild mobile clients and publish the normal web release.
