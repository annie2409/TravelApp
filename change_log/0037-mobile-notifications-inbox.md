# 0037 — Mobile Notifications Bell / Inbox

- **Date (UTC)**: 2026-11-28
- **PR / Commit**: TBD
- **Type**: feat
- **Affects**: mobile

## Summary
Adds mobile notifications bell + inbox parity with web
`supabaseNotificationsApi` / `NotificationBell`, including unread badge,
mark-read, and deep-links into trip tabs.

## Why
P1 leftover after trips / places / maps / collab — travelers need the same
activity inbox on device as on the web dashboard and trip header.

## How
- `mobile/src/lib/api/notifications.ts` — list / read / readAll
- `features/notifications/**` — store, user-channel subscribe, Modal inbox
- Wired into dashboard nav + trip workspace header (minimal ownership touch)
- `?tab=` query opens chat / itinerary / voting from a notification tap

## Migration / Rollout
None beyond existing Supabase `notifications` table + private `user:{id}`
realtime channel.

## Follow-ups
- Trip-card activity badges (web TripActivityBadge) if still desired on mobile
