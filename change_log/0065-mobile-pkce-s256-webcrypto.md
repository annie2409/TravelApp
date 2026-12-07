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

## Architecture decisions

Use &#96;expo-crypto&#96; (already available in Expo Go) rather than a custom native module or silencing the warning. Core helpers are injectable for Node unit tests; Expo wiring lives in &#96;webCryptoPolyfill.ts&#96;.

## Edge cases

If the runtime already has &#96;subtle.digest&#96; + &#96;getRandomValues&#96;, the polyfill is a no-op. Only SHA-256 is polyfilled (what auth-js needs for PKCE).

## Sources

[mobile/package-lock.json](https://github.com/annie2409/TravelApp/blob/d4295736250dba3de661879cf0f0ba4724eacfb4/mobile/package-lock.json) · [mobile/package.json](https://github.com/annie2409/TravelApp/blob/d4295736250dba3de661879cf0f0ba4724eacfb4/mobile/package.json) · [mobile/scripts/test-webcrypto-pkce.mjs](https://github.com/annie2409/TravelApp/blob/d4295736250dba3de661879cf0f0ba4724eacfb4/mobile/scripts/test-webcrypto-pkce.mjs)

<!-- merged-pr:51 -->
- **Merged at** 2026-12-07T05:23:11.000Z
- **Source** [PR #51](https://github.com/annie2409/TravelApp/pull/51) · [merge commit](https://github.com/annie2409/TravelApp/commit/d4295736250dba3de661879cf0f0ba4724eacfb4)
