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
