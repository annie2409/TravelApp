# 0028 — Mobile EAS, CI, and store packaging

- **Date (UTC)**: 2026-11-28
- **PR / Commit**: TBD
- **Type**: infra
- **Affects**: mobile | infra | docs

## Summary
Adds EAS build profiles, iOS/Android application IDs, branded icon/splash
assets, store listing scaffolding, and a Mobile CI workflow for the Expo app.

## Why
Store-ready beta needs bundle IDs, reproducible EAS profiles, and CI gates
before TestFlight/Play internal tracks — independent of feature screens.

## How
- `mobile/eas.json`: development / preview / production (+ draft Android submit).
- `mobile/app.json`: `com.wandersync.mobile` IDs; splash plugin on `#F0EEEA`.
- Replaced default Expo icon/splash with WanderSync sage globe mark.
- `.github/workflows/mobile.yml`: typecheck + foundation verify on `mobile/**`.
- `mobile/store/`: operator checklist + draft screenshots.
- Foundation script asserts IDs, `eas.json`, and store README.

## Migration / Rollout
Operators run `eas init` to write `extra.eas.projectId`, then link Apple/Play
credentials. No Vercel path; web staging remains Firebase App Hosting.

## Follow-ups
- Fill Expo project id + store submit credentials.
- Device-capture login/trips/map screenshots as those streams land.

## Architecture decisions

Mobile CI does &#42;&#42;not&#42;&#42; call &#96;eas build&#96; (credentials live on Expo). No Vercel path; web staging remains Firebase App Hosting. &#96;extra.eas.projectId&#96; omitted until operators run &#96;eas init&#96; (see &#96;mobile/store/README.md&#96;).

## Edge cases

Auth scheme/plugins from &#35;12 left intact; this PR only adds IDs + splash plugin options. &#96;expo-doctor&#96; is advisory in CI (needs Expo API / project link).

## Sources

[.github/workflows/mobile.yml](https://github.com/annie2409/TravelApp/blob/7f17b06f2403b370a0de6ad4feba7b8438019643/.github/workflows/mobile.yml) · [Architecture.md](https://github.com/annie2409/TravelApp/blob/7f17b06f2403b370a0de6ad4feba7b8438019643/Architecture.md) · [CI&#95;CD.md](https://github.com/annie2409/TravelApp/blob/7f17b06f2403b370a0de6ad4feba7b8438019643/CI_CD.md)

<!-- merged-pr:14 -->
- **Merged at** 2026-11-28T10:27:03.000Z
- **Source** [PR #14](https://github.com/annie2409/TravelApp/pull/14) · [merge commit](https://github.com/annie2409/TravelApp/commit/7f17b06f2403b370a0de6ad4feba7b8438019643)
