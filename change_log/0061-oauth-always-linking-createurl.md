# 0061 — Always Linking.createURL for OAuth redirect

Date: 2026-12-06
Type: fix
Affects: mobile

## Summary

Google OAuth still used `wandersync://login/callback` after PR #46 because
Expo Go runtime detection (`appOwnership` / `storeClient`) returned false on
device. `getAuthRedirectUrl()` now always calls `Linking.createURL`, which
yields `exp://` in Expo Go and `wandersync://` in native builds.

## Why

Metro logged `redirectTo= wandersync://login/callback` while serving #46;
Custom Tabs stayed stuck.

## How

- Remove brittle `isExpoGoRuntime` branch
- Always `Linking.createURL('login/callback')`
- Dev log of redirect + Constants ownership/environment

## Migration / Rollout

Same Supabase allowlist: `exp://**/--/login/callback`. Reload Expo Go.

## Follow-ups

WebCrypto / PKCE S256 polyfill still optional.

## Architecture decisions

Trust &#96;Linking.createURL&#96; (Expo Go → &#96;exp://&#96;, native → &#96;wandersync://&#96;). Drop &#96;isExpoGoRuntime&#96; / &#96;makeRedirectUri({ native })&#96;. Dev-log Constants ownership/environment for diagnosis.

## Edge cases

Undocumented in the PR.

## Sources

[docs/LOCAL&#95;DEV.md](https://github.com/annie2409/TravelApp/blob/c2e2809f8499c6e50659f2dc0f1976d918146e8e/docs/LOCAL_DEV.md) · [infra/variables.tf](https://github.com/annie2409/TravelApp/blob/c2e2809f8499c6e50659f2dc0f1976d918146e8e/infra/variables.tf) · [mobile/package-lock.json](https://github.com/annie2409/TravelApp/blob/c2e2809f8499c6e50659f2dc0f1976d918146e8e/mobile/package-lock.json)

<!-- merged-pr:47 -->
- **Merged at** 2026-12-06T06:33:42.000Z
- **Source** [PR #47](https://github.com/annie2409/TravelApp/pull/47) · [merge commit](https://github.com/annie2409/TravelApp/commit/c2e2809f8499c6e50659f2dc0f1976d918146e8e)
