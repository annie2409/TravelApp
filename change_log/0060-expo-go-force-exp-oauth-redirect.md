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
