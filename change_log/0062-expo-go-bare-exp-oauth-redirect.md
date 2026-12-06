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

## Architecture decisions

Trust &#96;Linking.createURL&#96; (Expo Go → &#96;exp://&#96;, native → &#96;wandersync://&#96;). Drop &#96;isExpoGoRuntime&#96; / &#96;makeRedirectUri({ native })&#96;. Dev-log Constants ownership/environment for diagnosis.

## Edge cases

Undocumented in the PR.

## Sources

[docs/LOCAL&#95;DEV.md](https://github.com/annie2409/TravelApp/blob/c2e2809f8499c6e50659f2dc0f1976d918146e8e/docs/LOCAL_DEV.md) · [infra/variables.tf](https://github.com/annie2409/TravelApp/blob/c2e2809f8499c6e50659f2dc0f1976d918146e8e/infra/variables.tf) · [mobile/package-lock.json](https://github.com/annie2409/TravelApp/blob/c2e2809f8499c6e50659f2dc0f1976d918146e8e/mobile/package-lock.json)

<!-- merged-pr:47 -->
- **Merged at** 2026-12-06T06:33:42.000Z
- **Source** [PR #47](https://github.com/annie2409/TravelApp/pull/47) · [merge commit](https://github.com/annie2409/TravelApp/commit/c2e2809f8499c6e50659f2dc0f1976d918146e8e)
