# 0063 — Auth redirect for four runtimes + callback route

Date: 2026-12-06
Type: fix
Affects: mobile

## Summary

Google OAuth redirect selection covers Expo Go (`exp://`) and native
(`wandersync://`) without mistaking bare native builds for Expo Go. A real
`/login/callback` route exchanges the auth code so deep links no longer show
Unmatched Route. Unit tests lock redirect selection across the four runtimes.

## Why

Benny’s Pixel returned `wandersync://login/callback?code=…` (native scheme)
then Expo Router had no matching screen. Expo Go bare misreports still need
`exp://`; native must keep `wandersync://`.

## How

- `resolveAuthRedirectUrl` / `isExpoGoRuntime` via `expo-application`
  applicationId (`host.exp.exponent`), expoGoConfig, storeClient, exp linking
  URI — never `expoVersion` / hostUri alone
- `app/login/callback.tsx` so `wandersync://` / `exp://` deep links exchange
  the code instead of Unmatched Route; race-safe `finishAuthUrl`
- `scripts/test-auth-redirect.mjs`
- Terraform defaults unchanged; `enable_supabase` still false (not live)

## Migration / Rollout

Rebuild / reload. Fresh Google sign-in required (prior codes are single-use).
Supabase allowlist must keep both `wandersync://login/callback` and
`exp://**/--/login/callback`.

## Follow-ups

Confirm live dashboard allowlist without Terraform apply; enable Terraform
only after import + full URL list.
