# 0084 — Trip read-only share, join requests, and collaborator invite flow

- **Date (UTC)**: 2026-12-13
- **PR / Commit**: `cursor/trip-share-and-invite-flow`
- **Type**: feat
- **Affects**: supabase | frontend | mobile | docs

## Summary

Replaced exposed raw invite codes (`Invite · <code/ID>`) across web and mobile with two separate 3-tier semantic actions: **Share** (read-only `/share/[shareToken]` preview with **Request to Join**) and **Invite** (direct edit-access `/join/[inviteCode]` link, collaborator list, and pending join-request approvals). Preserved post-auth `next` return routing end-to-end across sign-up, Google OAuth, and email magic links.

## Why

Displaying raw invite codes cluttered trip headers and conflated read-only itinerary previews with full collaborator edit access, while logged-out visitors lost their trip destination after completing authentication.

## How

- Added `supabase/migrations/20261213100000_trip_share_and_join_requests.sql`: `trips.shareToken` (separate from `inviteCode`), `trip_join_requests` with RLS and realtime broadcasts, and `SECURITY DEFINER` RPCs (`get_shared_trip`, `preview_trip_invite`, `request_to_join_trip`, `list_trip_join_requests`, `respond_trip_join_request`, updated `join_trip`).
- Web (`frontend/`): added `ShareTripModal`, `CollaboratorInviteModal` (with pending request badge and Approve/Decline), `/share/[token]` read-only itinerary + map preview, upgraded `/join/[code]`, and `authRedirect.ts` preserving validated `next` paths across `/login`, `/login/verify`, `/verify`, and `/auth/callback`.
- Mobile (`mobile/`): removed `Invite · {trip.inviteCode}`, added dynamic `Share` / `Invite` modals, `SharedTripScreen` (`/share/[token]`), `wandersync://share/*` deep links, and post-auth destination resumption.

## Migration / Rollout

Additive SQL migration (`20261213100000_trip_share_and_join_requests.sql`). Clients degrade gracefully (`s1.` read-only snapshot fallback and empty request list on `PGRST202`) if deployed before `supabase db push`.
