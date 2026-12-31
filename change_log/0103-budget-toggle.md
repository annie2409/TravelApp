# 0103 — Budget checkbox and currency dropdown

- **Date (UTC)**: 2026-12-31
- **PR / Commit**: Pending
- **Type**: feat
- **Affects**: web and mobile

## Summary
Set budget reveals optional amount and currency fields in both activity forms. The mobile currency dropdown opens above the form without moving the other fields.

## Why
Most activities can be planned without a price. The inline picker occupied much of the form and only showed the first 30 matches.

## How
Saved amounts including zero start checked. A disabled draft behaves like an empty amount when saving, while re-enabling before save restores the draft. Mobile uses a searchable floating menu with virtualized rows for the full catalog. Web retains its native select and optional search.

## Migration / Rollout
None.
