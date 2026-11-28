# 0027 — Mobile Auth Shell

- **Date (UTC)**: 2026-11-28
- **PR / Commit**: TBD
- **Type**: feat
- **Affects**: mobile

## Summary
Adds the first Supabase auth shell to the Expo app: SecureStore-backed sessions,
passwordless email magic link, Google via the **existing Supabase Google provider**
(same project as web), and an auth gate that routes between `/login` and home.

## Why
On-device collaboration needs the same verified Supabase identity as the web app
before trips, realtime, or offline slices can land.

## How
- `@supabase/supabase-js` + `expo-secure-store` for PKCE sessions
- `auth.signInWithOAuth({ provider: 'google' })` — reuses Supabase’s configured
  Google integration; no separate mobile Google client
- Deep-link callback `wandersync://login/callback` for magic link + Google
- Zustand auth store mirrors web hydrate / sign-out behavior
- Login UI reuses shared brand components and web copy patterns

## Migration / Rollout
Operators must allowlist `wandersync://login/callback` in Supabase Auth redirect
URLs (alongside the web `/login/verify` URL) and provide `EXPO_PUBLIC_SUPABASE_*`
via `mobile/.env`. Google Cloud still only needs the Supabase callback URI.

## Follow-ups
- Trips dashboard
- Invite join flow
- EAS / mobile CI

## Architecture decisions

Undocumented in the PR.

## Edge cases

Undocumented in the PR.

## Sources

[mobile/.env.example](https://github.com/annie2409/TravelApp/blob/20d7e647b738c883dcc84b2b9d2c71067ae7aae8/mobile/.env.example) · [mobile/app.json](https://github.com/annie2409/TravelApp/blob/20d7e647b738c883dcc84b2b9d2c71067ae7aae8/mobile/app.json) · [mobile/package-lock.json](https://github.com/annie2409/TravelApp/blob/20d7e647b738c883dcc84b2b9d2c71067ae7aae8/mobile/package-lock.json)

<!-- merged-pr:12 -->
- **Merged at** 2026-11-28T10:18:25.000Z
- **Source** [PR #12](https://github.com/annie2409/TravelApp/pull/12) · [merge commit](https://github.com/annie2409/TravelApp/commit/20d7e647b738c883dcc84b2b9d2c71067ae7aae8)
