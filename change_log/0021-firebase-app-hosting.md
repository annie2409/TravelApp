# 0021 — Firebase App Hosting for the Next.js frontend

- **Date (UTC)** 2026-11-28
- **Type** infra
- **Affects** frontend, CI and deployment

## Summary

Add Firebase App Hosting configuration for the Next.js app. The frontend uses Node.js 22 in CI and the hosting build. The runbook covers branch selection, browser settings, callback registration and rollout verification.

## Why

The two-developer team needs a stable staging URL to review changes. Firebase supports a branch-backed deployment that scales down when idle.

## Architecture decisions

Use `frontend/` as the application root. App Hosting runs Next.js. Supabase provides auth, PostgreSQL APIs and Realtime. The staging branch and production branch can deploy independently in separate Firebase projects.

## Edge cases

Staging uses real trip data when it points to the live Supabase project. Google sign-in, Maps and email redirects require the staging hostname in their respective allowlists. Changing the public Supabase key requires a fresh frontend build.

## Migration / Rollout

Configure the two Supabase Secret Manager references, connect `staging` and compare the successful rollout's commit with the branch tip. Verify the hosted login page on the backend's assigned HTTPS domain. [Firebase rollout runbook](../CI_CD.md#firebase-app-hosting).

## Sources

[.agents/read/README.md](https://github.com/annie2409/TravelApp/blob/ad063f00cbc58fd5a1ddb0f891c9bcba810c3f9c/.agents/read/README.md) · [.agents/read/project-map.md](https://github.com/annie2409/TravelApp/blob/ad063f00cbc58fd5a1ddb0f891c9bcba810c3f9c/.agents/read/project-map.md) · [.agents/read/recent-changes.md](https://github.com/annie2409/TravelApp/blob/ad063f00cbc58fd5a1ddb0f891c9bcba810c3f9c/.agents/read/recent-changes.md)

<!-- merged-pr:8 -->
- **Merged at** 2026-11-28T08:19:03.000Z
- **Source** [PR #8](https://github.com/annie2409/TravelApp/pull/8) · [merge commit](https://github.com/annie2409/TravelApp/commit/ad063f00cbc58fd5a1ddb0f891c9bcba810c3f9c)
