# 0048 — CI core journey and fuzz tests

- **Date (UTC)**: 2026-11-30
- **PR / Commit**: (pending)
- **Type**: infra / test
- **Affects**: frontend | mobile | ci

## Summary

Adds durable journey inventory and trip-realtime fuzz coverage to PR/main CI
so presence subscribe races and missing core surfaces fail before merge.

## Why

Rapid trip enter/leave crashed on the old presence-after-subscribe pattern.
CI already ran Jest and a sign-in Playwright check, but not presence fuzz or
broader journey smoke. Mobile CI only verified foundation files.

## Architecture decisions

Keep heavy Expo GUI / Maestro out of PR CI. Web: Jest lifecycle + randomized
multi-trip fuzz, Playwright core-route smoke and nav thrashing (offline to
hosted providers). Mobile: Node scripts for journey inventory and a lease/
zombie mock that rejects the legacy channel rule. Wired into existing
Staging and Mobile workflows.

## Edge cases

Unauthenticated web journeys only assert redirects/shell stability. Full
authenticated e2e remains local/manual. Fuzz uses deterministic PRNG seeds.

## Migration / Rollout

None. Local: `npm test` / `npm run test:ui` in `frontend/`; `npm test` in
`mobile/`.

## Follow-ups

Optional nightly authenticated Playwright once shared staging credentials
exist.

## Sources

`frontend/src/__tests__/supabaseRealtime*.ts` · `frontend/e2e/*` ·
`mobile/scripts/test-*.mjs` · `.github/workflows/{deploy,mobile}.yml`

## Sources

[.agents/read/recent-changes.md](https://github.com/annie2409/TravelApp/blob/84497fd16eb997e511dfb1ab7eda58a71e31c6f5/.agents/read/recent-changes.md) · [.github/workflows/deploy.yml](https://github.com/annie2409/TravelApp/blob/84497fd16eb997e511dfb1ab7eda58a71e31c6f5/.github/workflows/deploy.yml) · [.github/workflows/mobile.yml](https://github.com/annie2409/TravelApp/blob/84497fd16eb997e511dfb1ab7eda58a71e31c6f5/.github/workflows/mobile.yml)

<!-- merged-pr:34 -->
- **Merged at** 2026-11-30T10:21:14.000Z
- **Source** [PR #34](https://github.com/annie2409/TravelApp/pull/34) · [merge commit](https://github.com/annie2409/TravelApp/commit/84497fd16eb997e511dfb1ab7eda58a71e31c6f5)
