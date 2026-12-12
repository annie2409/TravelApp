# 0077 — Cross-platform 3-tier design system and WCAG AA contrast revamp

- **Date (UTC)**: 2026-12-12
- **PR / Commit**: TBD
- **Type**: feat
- **Affects**: frontend / mobile / docs

## Summary
Introduces a unified 3-tier design system (primitives, WCAG 2.1 AA semantic tokens, and shared component variants) across `frontend/` and `mobile/`, preserving WanderSync's botanical-sage and warm-linen aesthetic while eliminating low-contrast pairings such as white text on pastel sage (`#97B3AE`).

## Why
Audit across web and mobile surfaced widespread WCAG 2.1 AA failures: primary buttons, active chips, calendar controls, and chat bubbles paired `#FFFFFF` on `#97B3AE` (`2.24:1`), ghost actions/wordmarks used `#97B3AE` on `#F0EEEA` (`1.93:1`), the Places YouTube button rendered `#FFFFFF` on `#F0DDD6` (`1.31:1`), place tag pills hit `1.07:1`, muted text fell to `3.59:1`, and input borders sat at `1.38:1`.

## How
- Added `frontend/src/lib/designTokens.ts` and refactored `frontend/src/app/globals.css` + `frontend/tailwind.config.js` into Tier 1 primitives, Tier 2 AA/AAA semantic tokens (`#2F5D56` solid sage `7.44:1`, `#DCEBE6`/`#1B3935` soft sage `10.14:1`, `#857D73` control borders `>= 3.50:1`), and Tier 3 component classes.
- Mirrored the identical 3-tier tokens in `mobile/src/theme/tokens.ts` and shared primitives (`Button`, `Card`, `TextField`, `Chip`, `Badge`, `BrandMark`) plus feature screens.
- Added automated WCAG contrast & cross-platform parity unit tests (`frontend/src/__tests__/designTokens.contrast.test.ts`, `mobile/scripts/test-design-tokens-contrast.mjs`) and `docs/DESIGN_SYSTEM.md`.

## Migration / Rollout
None.

## Follow-ups
None.
