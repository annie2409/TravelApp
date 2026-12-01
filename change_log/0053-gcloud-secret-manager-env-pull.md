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

## Architecture decisions

Pull via &#96;gcloud secrets versions access&#96;. Writes &#96;frontend/.env.local&#96; and &#96;mobile/.env&#96; (gitignored). Never prints secret values. Mobile Supabase vars map from the same SM secrets as web. &#96;EXPO&#95;PUBLIC&#95;WEB&#95;ORIGIN&#96; uses SM when present, else staging App Hosting URL. Optional &#96;--seed-from-local&#96; creates missing SM secrets only. &#96;setup&#96; in…

## Edge cases

Missing required SM secrets → exit with &#42;&#42;names&#42;&#42; only. &#96;NEXT&#95;PUBLIC&#95;GOOGLE&#95;MAPS&#95;API&#95;KEY&#96; may be absent from SM (maps degrade). Localhost OAuth needs &#96;http://localhost:3000/login/verify&#96; allowlisted in Supabase Auth. PR CI may fail before a runner starts if the org GitHub Actions billing/spending limit is exhausted (infra, not this diff).

## Sources

[.agents/read/recent-changes.md](https://github.com/annie2409/TravelApp/blob/ff5ad264f61c95a644f1937739f9dfc02ea862f8/.agents/read/recent-changes.md) · [README.md](https://github.com/annie2409/TravelApp/blob/ff5ad264f61c95a644f1937739f9dfc02ea862f8/README.md) · [docs/LOCAL&#95;DEV.md](https://github.com/annie2409/TravelApp/blob/ff5ad264f61c95a644f1937739f9dfc02ea862f8/docs/LOCAL_DEV.md)

<!-- merged-pr:39 -->
- **Merged at** 2026-12-01T18:53:43.000Z
- **Source** [PR #39](https://github.com/annie2409/TravelApp/pull/39) · [merge commit](https://github.com/annie2409/TravelApp/commit/ff5ad264f61c95a644f1937739f9dfc02ea862f8)
