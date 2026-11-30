# 0050 — Wire YOUTUBE&#95;DATA&#95;API&#95;KEY into App Hosting runtime

- **Date (UTC)** 2026-11-30
- **Type** change

## Summary

Binds Secret Manager secret &#96;YOUTUBE&#95;DATA&#95;API&#95;KEY&#96; into Firebase App Hosting RUNTIME via &#96;frontend/apphosting.yaml&#96;, so &#96;/api/youtube/extract&#96; can use YouTube Data API v3 on staging after the next rollout.

## Why

PR &#35;28 shipped YouTube → itinerary extract with oEmbed fallback. The GCP key is created and stored; App Hosting needs this YAML binding (IAM already granted to &#96;wandersync-staging&#96;).

## Architecture decisions

RUNTIME-only availability (server extract route; never &#96;NEXT&#95;PUBLIC&#95;&#42;&#96;). No IP application restriction on the key: App Hosting egress IPs are not fixed; API restriction is YouTube Data API v3 only.

## Edge cases

Without the secret on a given rollout, extract still falls back to oEmbed. Local uses gitignored &#96;frontend/.env.local&#96; (not in this PR).

## Sources

[frontend/apphosting.yaml](https://github.com/annie2409/TravelApp/blob/a7f184fa04f07692014c5167b695af9a0b9ed9bd/frontend/apphosting.yaml)

<!-- merged-pr:37 -->
- **Merged at** 2026-11-30T12:27:59.000Z
- **Source** [PR #37](https://github.com/annie2409/TravelApp/pull/37) · [merge commit](https://github.com/annie2409/TravelApp/commit/a7f184fa04f07692014c5167b695af9a0b9ed9bd)
