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
