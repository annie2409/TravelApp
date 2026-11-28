# 0042 — docs: Google OAuth consent branding

- **Date (UTC)**: 2026-11-28
- **PR / Commit**: (this PR)
- **Type**: docs
- **Affects**: all

## Summary

Adds root `GOOGLE_OAUTH_CONSENT_BRANDING.md` explaining why Google consent shows `*.supabase.co`, how operators set App name in Google Cloud, and that WanderSync must not be hardcoded as final. Links from README, TestFlight runbook, and AGENTS.md do-later.

## Why

Consent branding is Google Cloud Console work, not Expo/app code. Agents need a durable deferral so they do not treat WanderSync as the permanent OAuth App name.

## How

- New operator doc at repo root.
- Minimal “see also” / auth notes in `README.md` and `TEST_FLIGHT_AND_STORE_STEPS.md`.
- `AGENTS.md` **Do later (operator)** pointer.

## Migration / Rollout

None in code. Operators update Google Cloud OAuth consent screen when a final (or interim) App name is chosen.

## Follow-ups

Operator: set consent App name per the new doc when the product name is decided; optional custom Auth domain later.
