# 0093 — Mobile itinerary reminders

- **Date (UTC)**: 2026-12-30
- **PR / Commit**: Pending
- **Type**: feat
- **Affects**: mobile

## Summary
Timed activities default to a 30-minute reminder. Travelers can change the default in Profile and override it or turn it off for a trip or activity in the itinerary list.

## Why
Travelers need a heads-up during their trip even when the app is closed.

## How
Expo schedules the nearest alerts on the device. The planner checks both dates against the trip range in the activity time zone, skips missed alerts and reconciles pending requests after refresh. Choices stay private to each profile on that device. Automated tests cover timing, inheritance, schedule changes, permission handling and account switches.

## Migration / Rollout
Rebuild the native apps with expo-notifications. No database changes. Open the app to refresh changes made elsewhere and refill the 60-request window.

## Follow-ups
Verify lock-screen delivery on both platforms with a timed activity, then move or delete it and check the old alert is gone.
