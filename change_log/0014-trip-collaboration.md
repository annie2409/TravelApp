# 0014 — Trip activity notifications and comment threads

- **Date (UTC)**: 2026-11-17
- **Type**: feat
- **Affects**: frontend, Supabase

## Summary
Trip members receive notifications for activity changes, trip edits, suggestions, votes, and comments, in addition to chat and member joins. Activity and suggestion cards have their own comment threads.

## How
Supabase triggers notify the other members and send private refresh events. Composite foreign keys bind each thread to its parent trip, and row policies restrict comments to current members. The dashboard bell listens on the authenticated user's private channel.

## Migration / Rollout
Apply `20261117080000_trip_collaboration.sql` before deploying the frontend. Comments are available in Supabase mode.
