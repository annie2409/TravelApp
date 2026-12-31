# 0100 — Optional activity budgets and currencies

- **Date (UTC)**: 2026-12-31
- **PR / Commit**: Pending
- **Type**: fix
- **Affects**: web and mobile

## Summary
Show the activity location and time before its optional budget. A missing currency leaves only the dollar amount. A blank amount hides the entire budget.

## Why
Travelers need to see where and when to go first. They may know the price without recording a currency or want to leave the cost unset.

## How
Both forms accept an amount without a currency and let travelers remove the currency. Uncoded amounts accept up to two decimal places. Clearing an amount saves both fields as null. Explicit zeros remain visible, including historical zeros whose original intent cannot be determined.

## Migration / Rollout
None. Existing nullable fields and versioned edits support clearing a budget.
