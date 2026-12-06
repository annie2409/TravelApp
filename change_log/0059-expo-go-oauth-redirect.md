# 0059 — Expo Go OAuth redirect

Date: 2026-12-06
Type: fix
Affects: mobile

## Summary

Google sign-in in Expo Go no longer redirects to `wandersync://login/callback`
(which Expo Go cannot open). Mobile now uses `makeRedirectUri` so Custom Tabs
return via `exp://…/--/login/callback`, while store/dev builds keep
`wandersync://login/callback`.

## Why

On a physical Pixel with Expo Go, Chrome Custom Tabs stuck after Google Continue
because no app handled `wandersync://`.

## How

- `getAuthRedirectUrl()` via `expo-auth-session` `makeRedirectUri`
- Shared redirect for Supabase `redirectTo` and `openAuthSessionAsync`
- Docs: allowlist `exp://**/--/login/callback` in Supabase Auth

## Migration / Rollout

Operator: Supabase → Authentication → URL Configuration → add
`exp://**/--/login/callback` (or the exact Metro `exp://` URL). Reload Expo Go.

## Follow-ups

None.

## Architecture decisions

Keep a single Supabase Google provider; no native Google SDK. Compute the redirect at runtime with &#96;expo-auth-session&#96; &#96;makeRedirectUri&#96; (&#96;native: wandersync://login/callback&#96;). Pass the &#42;&#42;same&#42;&#42; &#96;redirectTo&#96; into &#96;signInWithOAuth&#96; and &#96;openAuthSessionAsync&#96;.

## Edge cases

Expo Go host varies (&#96;127.0.0.1&#96; via &#96;adb reverse&#96;, or LAN IP) — allowlist &#96;exp://&#42;&#42;/--/login/callback&#96; (or the exact Metro URL). Magic links in Expo Go also need the current &#96;exp://&#96; URL allowlisted; store builds still use &#96;wandersync://&#96;. Operator must update Supabase Redirect URLs; this PR cannot change dashboard config.

## Sources

[README.md](https://github.com/annie2409/TravelApp/blob/816ac9cca889f4fea8067c22d1fbf4f21e49d73f/README.md) · [docs/LOCAL&#95;DEV.md](https://github.com/annie2409/TravelApp/blob/816ac9cca889f4fea8067c22d1fbf4f21e49d73f/docs/LOCAL_DEV.md) · [docs/TECH&#95;STACK.md](https://github.com/annie2409/TravelApp/blob/816ac9cca889f4fea8067c22d1fbf4f21e49d73f/docs/TECH_STACK.md)

<!-- merged-pr:45 -->
- **Merged at** 2026-12-06T05:37:15.000Z
- **Source** [PR #45](https://github.com/annie2409/TravelApp/pull/45) · [merge commit](https://github.com/annie2409/TravelApp/commit/816ac9cca889f4fea8067c22d1fbf4f21e49d73f)
