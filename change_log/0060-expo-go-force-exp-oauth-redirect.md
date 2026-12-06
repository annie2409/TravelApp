# 0060 — Force Expo Go exp:// OAuth redirect

Date: 2026-12-06
Type: fix
Affects: mobile

## Summary

Google OAuth in Expo Go still sent `redirect_to=wandersync://login/callback`,
so Chrome Custom Tabs never returned after account selection. Auth redirects
now detect Expo Go (`appOwnership` / `storeClient`) and always use
`Linking.createURL('login/callback')` → `exp://…/--/login/callback`.

## Why

PR #45 used `makeRedirectUri({ native: wandersync://… })`. On device the
authorize Intent still carried `wandersync://`, which no app handles.

## How

- `isExpoGoRuntime()` → `Linking.createURL`; else `wandersync://login/callback`
- Dev logs of `redirectTo` / authorize `redirect_to` for Metro diagnosis

## Migration / Rollout

Supabase Redirect URLs must include `exp://**/--/login/callback` (or the exact
Metro `exp://` URL). Reload Expo Go after pulling this fix.

## Follow-ups

Optional: polyfill WebCrypto so PKCE uses S256 instead of plain in Expo Go.

## Architecture decisions

Detect Expo Go via &#96;Constants.appOwnership === 'expo'&#96; or &#96;executionEnvironment === storeClient&#96;. Avoid &#96;makeRedirectUri({ native })&#96; for this callback. Dev &#96;console.log&#96; of &#96;redirectTo&#96; / authorize &#96;redirect&#95;to&#96; for Metro diagnosis.

## Edge cases

Supabase Redirect URLs must include &#96;exp://&#42;&#42;/--/login/callback&#96; (or the exact Metro URL). Store/dev builds still use &#96;wandersync://login/callback&#96;. Metro may warn WebCrypto missing (PKCE plain); separate follow-up.

## Sources

[docs/LOCAL&#95;DEV.md](https://github.com/annie2409/TravelApp/blob/0f72f29656fa4d253d6a6872290c22fcc44b7eb7/docs/LOCAL_DEV.md) · [mobile/scripts/verify-foundation.mjs](https://github.com/annie2409/TravelApp/blob/0f72f29656fa4d253d6a6872290c22fcc44b7eb7/mobile/scripts/verify-foundation.mjs) · [mobile/src/lib/auth/session.ts](https://github.com/annie2409/TravelApp/blob/0f72f29656fa4d253d6a6872290c22fcc44b7eb7/mobile/src/lib/auth/session.ts)

<!-- merged-pr:46 -->
- **Merged at** 2026-12-06T05:51:51.000Z
- **Source** [PR #46](https://github.com/annie2409/TravelApp/pull/46) · [merge commit](https://github.com/annie2409/TravelApp/commit/0f72f29656fa4d253d6a6872290c22fcc44b7eb7)
