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
