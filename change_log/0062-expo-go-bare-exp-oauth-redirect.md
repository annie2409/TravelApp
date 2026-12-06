# 0062 — Force exp:// when Expo Go reports bare

Date: 2026-12-06
Type: fix
Affects: mobile

## Summary

On Pixel Expo Go, Constants reported `executionEnvironment=bare` and
`appOwnership=null`, so `Linking.createURL` emitted `wandersync://login/callback`.
Auth now detects Expo Go via `expoGoConfig` / `expoVersion` / `linkingUri` and
builds `exp://<metro-host>/--/login/callback` explicitly.

## Why

PR #45–#47 still left Custom Tabs stuck; Metro logged wandersync redirect while
Benny saw “Google sign in cancelled” after account pick.

## How

- `expoGoAuthRedirectUrl()` for Expo Go
- Native builds still use `Linking.createURL` / wandersync scheme
- Terraform redirect defaults include `exp://**/--/login/callback`

## Migration / Rollout

Reload Expo Go. Supabase must keep the exp:// allowlist entry (already added).

## Follow-ups

Optional native `expo run:android` if Expo Go remains fragile; WebCrypto PKCE.
