# 0053 — gcloud Secret Manager env:pull for local dev

- **Date (UTC)**: 2026-11-30
- **PR / Commit**: (this PR)
- **Type**: infra
- **Affects**: infra | frontend | mobile

## Summary
Adds `npm run env:pull` to load gitignored local env files from GCP
Secret Manager (`travel-app-505913`), and extends `npm run setup` to
install frontend + mobile deps.

## Why
New developers with GCP access should clone, pull secrets, and run
without pasting keys by hand.

## How
- `scripts/env-pull.mjs` — `gcloud secrets versions access`; writes
  `frontend/.env.local` and `mobile/.env`; optional `--seed-from-local`.
- Root `package.json` script `env:pull`; `setup.js` runs `npm ci` in
  both packages and prefers env:pull over placeholders.
- README documents `gcloud auth login`, IAM, and the command sequence.

## Migration / Rollout
Requires `gcloud` + Secret Accessor (or broader) on `travel-app-505913`.
Pulls existing SM secrets used by App Hosting. Optional Maps key is
documented when absent from SM. Never commit pulled env files.

## Follow-ups
Add `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` to Secret Manager when a restricted
browser key is ready (`env:pull -- --seed-from-local`).
