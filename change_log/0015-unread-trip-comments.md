# 0015 — Unread comment badges

- **Date (UTC)**: 2026-11-17
- **Type**: feat
- **Affects**: frontend, Supabase

## Summary
Each activity and suggestion shows a badge for unread comments from other members. Opening a thread marks it read through the latest loaded comment. Read positions persist per account.

## How
One trip-wide query returns counts by thread and refreshes on private comment broadcasts. Membership-checked functions derive the reader from their session and prevent older requests from moving the read position backward.

## Migration / Rollout
Apply `20261117090000_unread_trip_comments.sql` before deploying the frontend. Existing comments from other members count as unread until the member opens the thread.
