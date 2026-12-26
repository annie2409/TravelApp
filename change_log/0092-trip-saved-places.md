# 0092 — Map sharing and private trip shortlists

- **Date (UTC)** 2026-12-24
- **PR / Commit** Pending
- **Type** feat
- **Affects** frontend, mobile

## Summary

Share map links to My Saved Places or a trip. Organize personal and trip lists by type, then open an editable activity from a private shortlist.

## Why

Saving a place used to repeat the preview lookup and delay list updates. Travelers also needed a way to collect candidates before choosing an itinerary.

## How

- Keep mobile list tabs compact and group Google Maps, YouTube and manual entry under Add. Maps accepts links for individual places and public My Maps collections without a file step.
- Infer categories from place data and names. Preserve user choices and group uncategorized older entries without rewriting them.
- Show labeled trip navigation, day shortcuts and numbered stops. Plan pre-fills an activity without copying private notes. See the [planning study](../docs/TRIP_PLANNING_STUDY.md).
- Reuse the in-flight preview for a pasted or shared link and immediately display the confirmed entry.
- Read Apple Maps and other map links locally when they include a label or coordinates. Opaque links may require a name.
- Store trip selections as private list memberships keyed by profile and trip. Repeated additions are idempotent. Removing a membership preserves the library entry.
- Offer a retry when a trip save succeeds only in the personal library.

## Migration / Rollout

The existing Supabase tables support this change. Rebuild native clients for Expo Sharing and the iOS App Group. Publish web changes through the staging workflow.

## Follow-ups

Verify sharing on a signed iOS device. Private list memberships for deleted trips can be cleaned up separately.
