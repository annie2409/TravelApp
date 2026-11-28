# 0011 — Trip date validation

- **Date (UTC)**: 2026-11-15
- **PR / Commit**: Pending
- **Type**: fix
- **Affects**: frontend

## Summary
New Trip requires the end date to be strictly after the start date when both are provided, regardless of entry order. Invalid or equal dates show an accessible inline alert and cannot be submitted.

## Why
Prevent accidental reversed trip ranges and guide users while entering dates.

## How
Date picker bounds follow the opposite field. Validation updates immediately and clears when dates are corrected or one date is removed. Component tests cover both entry orders, equal dates, blocked submission, and successful correction.

## Migration / Rollout
None. Dates remain optional; comparisons are relative to each other, not today.
