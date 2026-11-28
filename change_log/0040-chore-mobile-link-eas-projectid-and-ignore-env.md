# 0040 — chore(mobile): link EAS projectId and ignore .env

- **Date (UTC)** 2026-11-28
- **Type** chore

## Summary

Links the Expo/EAS project for WanderSync mobile and tightens local env gitignore. No secrets in this PR — EAS &#96;EXPO&#95;PUBLIC&#95;&#42;&#96; Supabase values were set on the Expo project via CLI only.

## Why

Store/EAS builds need a linked &#96;projectId&#96;, and local Expo Go &#96;.env&#96; must stay out of git.

## Architecture decisions

Created/linked &#96;&#64;bennyhwanggggg/wandersync-mobile&#96; (&#96;projectId&#96; &#96;5a2a0690-f96b-4424-8db1-085a3a872263&#96;). Public Supabase URL + publishable key live as EAS project env vars (development / preview / production), not in the repo.

## Edge cases

Root &#96;.gitignore&#96; already ignored &#96;&#42;&#42;/.env&#96;; &#96;mobile/.gitignore&#96; now also ignores &#96;.env&#96; / &#96;.env.&#42;&#96; while keeping examples.

## Sources

[mobile/.gitignore](https://github.com/annie2409/TravelApp/blob/6a80810c82c2cc64c86b2ef9876310a4c58d42f4/mobile/.gitignore) · [mobile/app.json](https://github.com/annie2409/TravelApp/blob/6a80810c82c2cc64c86b2ef9876310a4c58d42f4/mobile/app.json)

<!-- merged-pr:25 -->
- **Merged at** 2026-11-28T20:04:10.000Z
- **Source** [PR #25](https://github.com/annie2409/TravelApp/pull/25) · [merge commit](https://github.com/annie2409/TravelApp/commit/6a80810c82c2cc64c86b2ef9876310a4c58d42f4)
