# 0033 — Mobile Collab Chat / Voting / Comments

- **Date (UTC)**: 2026-11-28
- **PR / Commit**: TBD
- **Type**: feat
- **Affects**: mobile

## Summary
Adds mobile trip collaboration: chat + presence, voting/suggestions,
comment threads with unread badges, and a dedicated realtime subscription
layer mirroring web Supabase APIs.

## Why
P1 web-parity after the trips shell — groups need the same live chat,
suggestion voting, and activity comments on device.

## How
- `mobile/src/lib/api/{chat,voting,comments}.ts` — Supabase parity
- `mobile/src/lib/realtime/**` — private trip channel, presence, typing,
  AppState reconcile (WS-Collab exclusive owner)
- `features/chat` ChatPanel + PresenceBar
- `features/voting` VotingPanel (suggest / vote / delete)
- `features/comments` TripComments + TripCommentUnread badges
- Trip workspace tabs: Voting + Chat enabled; Map tab opens `/map/[tripId]`

## Migration / Rollout
None beyond existing Supabase Realtime + mobile `.env`. Activity-item
comment hooks on itinerary remain available for a follow-up import.

## Follow-ups
- Wire `TripComments kind="activity"` into itinerary cards
- Pass live itinerary pins into maps shell

## Architecture decisions

Undocumented in the PR.

## Edge cases

Undocumented in the PR.

## Sources

[mobile/scripts/verify-foundation.mjs](https://github.com/annie2409/TravelApp/blob/44778645471b56fa3f770b775441ff3bff70ca44/mobile/scripts/verify-foundation.mjs) · [mobile/src/features/chat/ChatPanel.tsx](https://github.com/annie2409/TravelApp/blob/44778645471b56fa3f770b775441ff3bff70ca44/mobile/src/features/chat/ChatPanel.tsx) · [mobile/src/features/chat/PresenceBar.tsx](https://github.com/annie2409/TravelApp/blob/44778645471b56fa3f770b775441ff3bff70ca44/mobile/src/features/chat/PresenceBar.tsx)

<!-- merged-pr:18 -->
- **Merged at** 2026-11-28T10:54:26.000Z
- **Source** [PR #18](https://github.com/annie2409/TravelApp/pull/18) · [merge commit](https://github.com/annie2409/TravelApp/commit/44778645471b56fa3f770b775441ff3bff70ca44)
