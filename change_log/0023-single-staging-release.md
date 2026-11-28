# 0023 — Release the Supabase application to one staging environment

- **Date (UTC)** 2026-11-28
- **Type** breaking
- **Affects** frontend, backend, deployment and agent context

## Summary

Retire the Express, Socket.io and Prisma application and its container deployment workflows. The web app uses Supabase for authentication, database operations and private Realtime channels. Changes to the application on main go through one Firebase and Supabase staging pipeline.

## Why

The team needs both developers to see deployment failures while keeping one hosted database and one frontend environment.

## Architecture decisions

CI runs the SQL migrations and authorization suites on a GitHub runner. Playwright checks the built login flow in Chrome using a simulated email provider. Staging uses a keyless Google service account for App Hosting and a GitHub database secret for migrations. A live smoke test verifies the expected commit and the start of Google sign-in. The failure job opens or updates a GitHub issue for both maintainers.

## Edge cases

Existing trips use the shared Supabase project. Manually installed schema needs a verified history baseline before CLI migration. A frontend rollback does not reverse a committed migration. Private channel policies and verified user profiles continue to enforce membership.

## Migration / Rollout

See the [staging runbook](../CI_CD.md) for credentials, first deployment, notifications and recovery.

## Sources

[.agents/read/README.md](https://github.com/annie2409/TravelApp/blob/ad063f00cbc58fd5a1ddb0f891c9bcba810c3f9c/.agents/read/README.md) · [.agents/read/project-map.md](https://github.com/annie2409/TravelApp/blob/ad063f00cbc58fd5a1ddb0f891c9bcba810c3f9c/.agents/read/project-map.md) · [.agents/read/recent-changes.md](https://github.com/annie2409/TravelApp/blob/ad063f00cbc58fd5a1ddb0f891c9bcba810c3f9c/.agents/read/recent-changes.md)

<!-- merged-pr:8 -->
- **Merged at** 2026-11-28T08:19:03.000Z
- **Source** [PR #8](https://github.com/annie2409/TravelApp/pull/8) · [merge commit](https://github.com/annie2409/TravelApp/commit/ad063f00cbc58fd5a1ddb0f891c9bcba810c3f9c)
