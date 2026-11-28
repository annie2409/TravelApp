# 0041 — docs: TestFlight and store operator steps

- **Date (UTC)**: 2026-11-28
- **PR / Commit**: (this PR)
- **Type**: docs
- **Affects**: mobile / infra

## Summary

Adds root `TEST_FLIGHT_AND_STORE_STEPS.md` — thorough operator runbook for Apple TestFlight / App Store and Google Play via EAS. No secrets.

## Why

EAS project link, public env, preview verify, and Supabase `wandersync://login/callback` allowlist are done; operators still need a single checked path for ASC API key → `eas credentials`, TestFlight, and Play.

## How

- Root doc covering prerequisites (done), Supabase allowlist (done), Apple membership, ASC API key + EAS attach (emphasized next), TestFlight → review, Play Console + service account, listing checklist, and `mobile/` eas build/submit commands.

## Migration / Rollout

None. Operator-only documentation.

## Follow-ups

Operator: Apple membership (if needed) → ASC app + `.p8` API key → `eas credentials` → iOS submit / TestFlight; then Play path.
