# 0035 — Document staging deployments and verified release links

- **Date (UTC)** 2026-11-28
- **Type** change

## Summary

Link the README, release runbook, architecture and contributor guides to the active web release. The repository About website now opens Firebase staging. The mobile release guide links back to the web runbook.

## Why

GitHub previously displayed Vercel Preview and Production deployments alongside the shared staging environment, and its About website linked to the old provider. Developers need a reliable way to find the release serving requests.

## Architecture decisions

GitHub Actions records staging deployments for the Firebase frontend and shared Supabase backend. The runbook links to deployment history, main workflow runs, the Firebase console and the live revision. Native Expo builds retain their separate distribution profiles. Tagged GitHub Releases are a separate feature.

## Edge cases

A manual database verification can succeed without deploying the frontend, and documentation or mobile changes can advance main without a web rollout. Compare the served commit with the most recent successful Firebase deployment step.

## Sources

[AGENTS.md](https://github.com/annie2409/TravelApp/blob/f2c02f8fde3328f2c3fbcd2e57bf2c6a85a8a910/AGENTS.md) · [Architecture.md](https://github.com/annie2409/TravelApp/blob/f2c02f8fde3328f2c3fbcd2e57bf2c6a85a8a910/Architecture.md) · [CI&#95;CD.md](https://github.com/annie2409/TravelApp/blob/f2c02f8fde3328f2c3fbcd2e57bf2c6a85a8a910/CI_CD.md)

<!-- merged-pr:22 -->
- **Merged at** 2026-11-28T11:03:02.000Z
- **Source** [PR #22](https://github.com/annie2409/TravelApp/pull/22) · [merge commit](https://github.com/annie2409/TravelApp/commit/f2c02f8fde3328f2c3fbcd2e57bf2c6a85a8a910)
