# 0041 — docs: TestFlight and store operator steps

- **Date (UTC)**: 2026-11-28
- **PR / Commit**: (this PR)
- **Type**: docs
- **Affects**: mobile / infra

## Summary

Adds root `TEST_FLIGHT_AND_STORE_STEPS.md` — thorough operator runbook for Apple TestFlight / App Store and Google Play via EAS. No secrets.

## Why

EAS project link, public env, preview verify, and Supabase `wandersync://login/callback` allowlist are done; operators still need a single checked path for ASC API key → `eas credentials`, TestFlight, and Play.

## How

- Root doc covering prerequisites (done), Supabase allowlist (done), Apple membership, ASC API key + EAS attach (emphasized next), TestFlight → review, Play Console + service account, listing checklist, and `mobile/` eas build/submit commands.

## Migration / Rollout

None. Operator-only documentation.

## Follow-ups

Operator: Apple membership (if needed) → ASC app + `.p8` API key → `eas credentials` → iOS submit / TestFlight; then Play path.

## Architecture decisions

None — documentation only. Points at existing &#96;mobile/eas.json&#96; / &#96;mobile/store/README.md&#96;.

## Edge cases

Re-verify steps included if Supabase project or Apple credentials are reset. Secrets stay out of git.

## Sources

[TEST&#95;FLIGHT&#95;AND&#95;STORE&#95;STEPS.md](https://github.com/annie2409/TravelApp/blob/991ad67373d73d0ac537d68302dc33b976cd912c/TEST_FLIGHT_AND_STORE_STEPS.md)

<!-- merged-pr:26 -->
- **Merged at** 2026-11-28T20:17:55.000Z
- **Source** [PR #26](https://github.com/annie2409/TravelApp/pull/26) · [merge commit](https://github.com/annie2409/TravelApp/commit/991ad67373d73d0ac537d68302dc33b976cd912c)
