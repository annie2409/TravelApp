# 0110 — Show itinerary comment totals

- **Date (UTC)** 2026-12-31
- **PR / Commit** Pending
- **Type** feat
- **Affects** backend, frontend, mobile

## Summary
Itinerary threads start collapsed. Each activity shows “No comments”, “1 comment” or the total, with a separate unread badge. Travelers can open an empty thread to post the first comment.

## Why
The unread badge disappears after reading. Travelers still need to see which activities have a discussion.

## How
One membership-checked query counts all comments and unread comments per thread. Counts refresh on posts, read receipts and private trip updates. Comment bodies load only when opened. The total includes the reader’s posts and comments older than the latest 100.

## Migration / Rollout
Apply `20261231080000_trip_comment_counts.sql` before releasing the web and mobile clients. Existing clients can continue calling `unread_trip_comments`.
