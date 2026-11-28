# 0032 — chore: retire redundant Vercel frontend deployment config

- **Date (UTC)** 2026-11-28
- **Type** chore

## Summary

Disconnect the Vercel project from &#96;annie2409/TravelApp&#96; and remove &#96;frontend/vercel.json&#96;. Vercel confirmed the project has no connected repository. The release runbook now links to the revision served by Firebase.

## Why

Vercel was still processing commits and sometimes rejected previews because it could not verify the author. Firebase App Hosting and Supabase already serve the team's shared staging environment.

## Architecture decisions

GitHub Actions tests incoming application changes, applies pending Supabase migrations after merge, deploys the frontend to Firebase and smoke-tests the release. The existing post-merge agent harness assigns this maintenance record its journal number, including when other PRs merge concurrently.

## Edge cases

Disconnecting the project before removing its Git deployment opt-out prevented the cleanup itself from triggering a Vercel build. Other projects share the same Vercel GitHub App installation. The legacy custom domain can continue serving its last Vercel deployment.

## Sources

[CI&#95;CD.md](https://github.com/annie2409/TravelApp/blob/1aa48dd93653052da32c7ba850fd3c52d82f6040/CI_CD.md)

<!-- merged-pr:13 -->
- **Merged at** 2026-11-28T10:47:56.000Z
- **Source** [PR #13](https://github.com/annie2409/TravelApp/pull/13) · [merge commit](https://github.com/annie2409/TravelApp/commit/1aa48dd93653052da32c7ba850fd3c52d82f6040)
