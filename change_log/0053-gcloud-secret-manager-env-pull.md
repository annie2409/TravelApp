# 0053 — gcloud Secret Manager env:pull for local dev

- **Date (UTC)**: 2026-11-30
- **PR / Commit**: (this PR)
- **Type**: infra
- **Affects**: infra | frontend | mobile

## Summary
Adds `npm run env:pull` from GCP Secret Manager (`travel-app-505913`),
extends `setup` for frontend + mobile installs, and ships
`docs/LOCAL_DEV.md` for full local functionality (web, mobile, Auth,
Maps, YouTube, Gemini, day-route, calendar, Supabase hosted vs CLI).

## Why
New developers with GCP access should clone, pull secrets, and run
every product surface without pasting keys by hand.

## How
- `scripts/env-pull.mjs` — SM → `frontend/.env.local` + `mobile/.env`;
  optional `--seed-from-local`.
- Root `env:pull`; `setup.js` `npm ci` in both packages.
- README short path + link to `docs/LOCAL_DEV.md`.

## Migration / Rollout
Needs `gcloud` + Secret Accessor on `travel-app-505913`. Allowlist
`http://localhost:3000/login/verify` in Supabase Auth. Maps key still
optional / may be absent from SM. Never commit pulled env files.

## Follow-ups
Store Maps browser key in SM when ready; fix org GitHub Actions billing
if PR CI jobs fail before a runner starts.
