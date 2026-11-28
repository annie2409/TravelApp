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
