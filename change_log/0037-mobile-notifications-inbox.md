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

## Architecture decisions

Undocumented in the PR.

## Edge cases

Undocumented in the PR.

## Sources

[mobile/scripts/verify-foundation.mjs](https://github.com/annie2409/TravelApp/blob/8ca5e907b7082bcc52184d65c8cd96fd07f6f081/mobile/scripts/verify-foundation.mjs) · [mobile/src/app/trip/&#91;id&#93;/index.tsx](https://github.com/annie2409/TravelApp/blob/8ca5e907b7082bcc52184d65c8cd96fd07f6f081/mobile/src/app/trip/%5Bid%5D/index.tsx) · [mobile/src/features/notifications/NotificationBell.tsx](https://github.com/annie2409/TravelApp/blob/8ca5e907b7082bcc52184d65c8cd96fd07f6f081/mobile/src/features/notifications/NotificationBell.tsx)

<!-- merged-pr:21 -->
- **Merged at** 2026-11-28T11:16:15.000Z
- **Source** [PR #21](https://github.com/annie2409/TravelApp/pull/21) · [merge commit](https://github.com/annie2409/TravelApp/commit/8ca5e907b7082bcc52184d65c8cd96fd07f6f081)
