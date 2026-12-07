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
