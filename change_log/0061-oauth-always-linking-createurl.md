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
