# 0065 — Mobile PKCE S256 via WebCrypto polyfill

Date: 2026-12-07
Type: fix
Affects: mobile

## Summary

Supabase auth-js fell back to PKCE `plain` on React Native because Hermes
lacks `crypto.subtle`, logging “WebCrypto API is not supported”. Install an
`expo-crypto` WebCrypto polyfill before auth so Google OAuth uses
`code_challenge_method=s256` in Expo Go and native builds.

## Why

S256 is the secure PKCE method. The plain fallback is weaker and noisy in the
debugger; Expo Go and `expo run:*` both ship `expo-crypto`.

## How

- `mobile/src/lib/crypto/webCryptoPolyfill.ts` (+ core helpers)
- Import from `_layout` / `supabase` bootstrap
- Direct `expo-crypto` dependency; unit tests for S256 selection

## Migration / Rollout

No operator action. Reload Metro / rebuild native to pick up the polyfill.

## Follow-ups

None.
