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

## Architecture decisions

Trust &#96;Linking.createURL&#96; (Expo Go → &#96;exp://&#96;, native → &#96;wandersync://&#96;). Drop &#96;isExpoGoRuntime&#96; / &#96;makeRedirectUri({ native })&#96;. Dev-log Constants ownership/environment for diagnosis.

## Edge cases

Undocumented in the PR.

## Sources

[docs/LOCAL&#95;DEV.md](https://github.com/annie2409/TravelApp/blob/c2e2809f8499c6e50659f2dc0f1976d918146e8e/docs/LOCAL_DEV.md) · [infra/variables.tf](https://github.com/annie2409/TravelApp/blob/c2e2809f8499c6e50659f2dc0f1976d918146e8e/infra/variables.tf) · [mobile/package-lock.json](https://github.com/annie2409/TravelApp/blob/c2e2809f8499c6e50659f2dc0f1976d918146e8e/mobile/package-lock.json)

<!-- merged-pr:47 -->
- **Merged at** 2026-12-06T06:33:42.000Z
- **Source** [PR #47](https://github.com/annie2409/TravelApp/pull/47) · [merge commit](https://github.com/annie2409/TravelApp/commit/c2e2809f8499c6e50659f2dc0f1976d918146e8e)
