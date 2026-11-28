# 0022 — Google sign-in through Supabase

- **Date (UTC)** 2026-11-28
- **Type** feat
- **Affects** frontend, hosted authentication

## Summary

Firebase builds can offer Google sign-in through Supabase Auth. Email magic links remain available.

## Why

The previous Google browser client rejected the staging hostname. A team-owned OAuth client and a stable Supabase callback let the team manage social sign-in for both environments.

## Architecture decisions

Google returns users to Supabase. The frontend completes social sign-in on its own origin with PKCE and retrieves the existing verified profile. App IDs and trip memberships remain the source of authorization.

## Edge cases

Preserve the previous Google client as an accepted audience for older builds. A denied sign-in must not take a user to the dashboard using an earlier session.

## Migration / Rollout

Enter credentials in Supabase, allow each frontend callback, and test existing trips, session refresh and sign-out in staging before enabling production. [Provider configuration](../supabase/README.md#social-sign-in).

## Sources

[.agents/read/README.md](https://github.com/annie2409/TravelApp/blob/ad063f00cbc58fd5a1ddb0f891c9bcba810c3f9c/.agents/read/README.md) · [.agents/read/project-map.md](https://github.com/annie2409/TravelApp/blob/ad063f00cbc58fd5a1ddb0f891c9bcba810c3f9c/.agents/read/project-map.md) · [.agents/read/recent-changes.md](https://github.com/annie2409/TravelApp/blob/ad063f00cbc58fd5a1ddb0f891c9bcba810c3f9c/.agents/read/recent-changes.md)

<!-- merged-pr:8 -->
- **Merged at** 2026-11-28T08:19:03.000Z
- **Source** [PR #8](https://github.com/annie2409/TravelApp/pull/8) · [merge commit](https://github.com/annie2409/TravelApp/commit/ad063f00cbc58fd5a1ddb0f891c9bcba810c3f9c)
