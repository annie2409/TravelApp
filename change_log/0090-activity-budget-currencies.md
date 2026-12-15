# 0090 — Activity budget currencies

- **Date (UTC)**: 2026-12-14
- **Type**: feat
- **Affects**: web, mobile, database

## Summary

Activity budgets can carry an explicitly selected currency on web and mobile. Currency search uses a pinned offline ISO 4217 circulating-currency catalogue and accepts country, currency name and code.

## Why

A dollar sign alone does not identify the currency of an activity in a multi-country itinerary.

## How

The nullable currency column is constrained to supported codes and uses existing trip-member policies. Existing amounts are not rewritten or assigned a currency. Uncoded values remain labelled as currency not recorded. Currency changes do not convert amounts; unrelated edits leave the budget pair untouched. Duplicate and calendar paste copy both fields. A version-aware write boundary preserves the saved pair when an older client resends a stale amount; its other edits still save.

## Migration / Rollout

Apply the additive migration before clients write currency codes. Verify currency-aware web rendering before distributing native editing. After coded values exist, do not restore a web build that labels every budget with a dollar sign.

## Verification

Earlier local SQL, web, mobile and browser checks passed; the mobile suite required a space-free path alias. An earlier browser gate failed a filtered-drag journey that also failed on clean main; its test repair has since merged. Current-version checks and cross-client live verification remain pending.
