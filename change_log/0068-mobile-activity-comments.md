# 0068 — Mobile activity comments

- **Date (UTC)**: 2026-12-07
- **PR / Commit**: TBD
- **Type**: feat
- **Affects**: mobile

## Summary
Wired mobile activity comment threads into itinerary activity cards. Mobile now
uses the existing trip comment component for itinerary items, matching the web
activity-comment workflow.

## Why
The parity audit found that suggestion comments were available on mobile, but
activity comments were only exposed in the web itinerary UI.

## How
- Reused `TripComments` with `kind="activity"` in `ItineraryPanel`.
- Kept activity comments online-only so offline itinerary snapshots stay
  read-only and avoid Supabase writes.

## Migration / Rollout
None. Uses the existing Supabase trip comment APIs and unread provider.

## Follow-ups
- Consider surfacing activity comment counts in compact calendar rows.

## Architecture decisions

Undocumented in the PR.

## Edge cases

Undocumented in the PR.

## Sources

[mobile/src/features/itinerary/ItineraryPanel.tsx](https://github.com/annie2409/TravelApp/blob/3a5ebfa015a7042cbb484be123b81813453f94ab/mobile/src/features/itinerary/ItineraryPanel.tsx)

<!-- merged-pr:54 -->
- **Merged at** 2026-12-07T12:47:16.000Z
- **Source** [PR #54](https://github.com/annie2409/TravelApp/pull/54) · [merge commit](https://github.com/annie2409/TravelApp/commit/3a5ebfa015a7042cbb484be123b81813453f94ab)
