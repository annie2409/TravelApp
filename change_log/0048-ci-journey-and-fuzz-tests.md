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
