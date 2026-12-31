# 0099 — Custom trip notification timing

- **Date (UTC)** 2026-12-31
- **PR / Commit** `feat/trip-notification-settings`
- **Type** feat
- **Affects** mobile

## Summary

Trip settings now has a Trip notifications button with the current reminder timing. Tap it to inherit the profile default, turn reminders off, get notified at activity start, or enter hours and minutes before an activity.

## Why

The inline picker crowded the settings menu and restricted travelers to preset intervals.

## How

- Share the editor across the profile, trip and individual timed activities. Keep edits local until Save. Activity settings take precedence over trip and profile settings.
- Preserve stored minutes and zero for Off. Store the start-time choice separately. Allow custom durations from one minute through 24 hours and keep both activities and alerts within trip dates in the activity time zone.
- Show when the device blocks delivery or a refresh needs a connection. Cover persistence, permission prompts, timing boundaries, changes and cancellation in the mobile tests.

## Migration / Rollout

Rebuild the mobile app. Existing reminder choices are retained. No database or native configuration changes.
