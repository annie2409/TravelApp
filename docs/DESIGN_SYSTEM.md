# WanderSync Design System & WCAG 2.1 AA Contrast Guide

This document defines the shared 3-tier design system for the Next.js web app (`frontend/`) and Expo React Native app (`mobile/`). Engineers and coding agents must consume **Tier 2 semantic tokens** and **Tier 3 component variants** rather than pairing raw primitive colors ad hoc.

## Brand Identity Principles

1. **Preserve the calm botanical-sage & warm-linen travel mood.** The app canvas remains `#F0EEEA` (warm alabaster), cards remain `#FFFFFF`, soft sage pills/highlights use `#DCEBE6`, and secondary warm travel accents use `#F3E1DA`.
2. **Never place white text on pastel/light sage or pastel clay.** Pastel sage (`#97B3AE`) has a `2.24:1` contrast ratio with `#FFFFFF` (failing WCAG 2.1 AA `4.5:1`).
   - Solid primary actions use **deep botanical sage** (`accent-primary: #2F5D56`) with crisp white (`accent-primary-fg: #FFFFFF` — **`7.44:1`**).
   - Airy pastel sage chips/pills use **`accent-soft: #DCEBE6`** paired with **deep pine foreground** (`accent-soft-fg: #1B3935` — **`10.14:1`**).
3. **Every interactive control boundary meets `>= 3.0:1` non-text contrast (WCAG 1.4.11).** Inputs, selects, filter chips, and secondary buttons use `border` (`#857D73` — `3.50:1` on canvas, `4.06:1` on card surfaces), while non-interactive structural dividers use `border-subtle` (`#CFC7BC`).

---

## Architecture: 3-Tier Token Hierarchy

Following Radix Colors, Material 3, and Tailwind semantic token conventions, styling is separated into three layers:

| Tier | Purpose | Web source of truth | Mobile source of truth |
|---|---|---|---|
| **Tier 1 — Primitives** | Raw color ramps (`sage`, `linen`, `pine`, `clay`, status/category solids), spacing (`4px` grid), radii, elevation shadows, font families (`Clash Display`, `Satoshi`) | `frontend/src/lib/designTokens.ts` (`primitives`), `:root` in `frontend/src/app/globals.css` | `mobile/src/theme/tokens.ts` (`primitives`, `spacing`, `radii`, `shadows`, `typography`) |
| **Tier 2 — Semantic tokens** | Intent-driven foreground/background/border pairs guaranteed to pass WCAG 2.1 AA (`>= 4.5:1` normal text, `>= 3.0:1` large text & UI controls) | `frontend/src/lib/designTokens.ts` (`semantic`), CSS custom properties & `frontend/tailwind.config.js` | `mobile/src/theme/tokens.ts` (`semantic`, `colors`) |
| **Tier 3 — Component variants** | Reusable buttons, chips, badges, inputs, cards, tabs, segmented controls, and modals | `@layer components` in `frontend/src/app/globals.css` + helpers in `designTokens.ts` | `mobile/src/components/ui/{Button,Card,TextField,Chip,Badge,Label,Text}.tsx` |

---

## Tier 2 Semantic Token Reference & Verified Contrast Ratios

| Semantic Role | Web CSS Variable | Mobile Token | Hex | Paired Against | Contrast Ratio | WCAG 2.1 Target |
|---|---|---|---|---|---|---|
| Canvas background | `--canvas` | `colors.canvas` | `#F0EEEA` | — | — | Base surface |
| Card / modal surface | `--surface` | `colors.surface` | `#FFFFFF` | — | — | Elevated surface |
| Subtle container | `--surface-subtle` | `colors.surfaceSubtle` | `#E7E3DC` | — | — | Recessed surface |
| Form input fill | `--input-bg` | `colors.inputBg` | `#F8F7F4` | — | — | Control surface |
| Primary text | `--text-primary` | `colors.textPrimary` | `#1E2B28` | `#F0EEEA` / `#FFFFFF` | **12.66:1** / **14.67:1** | `>= 4.5:1` (AAA) |
| Secondary text | `--text-secondary` | `colors.textSecondary` | `#384B47` | `#F0EEEA` / `#FFFFFF` | **8.00:1** / **9.27:1** | `>= 4.5:1` (AAA) |
| Muted / placeholder | `--text-muted` | `colors.textMuted` | `#516560` | `#F0EEEA` / `#FFFFFF` / `#F8F7F4` | **5.36:1** / **6.21:1** / **5.80:1** | `>= 4.5:1` (AA) |
| Primary solid CTA | `--accent-primary` + `--accent-primary-fg` | `colors.accentPrimary` + `colors.accentPrimaryFg` | `#FFFFFF` on `#2F5D56` | Hover `#244A44` | **7.44:1** (hover **9.82:1**) | `>= 4.5:1` (AAA) |
| Interactive sage text | `--accent-text` | `colors.accentText` | `#28524C` | `#F0EEEA` / `#FFFFFF` | **7.55:1** / **8.74:1** | `>= 4.5:1` (AAA) |
| Soft sage chip/pill | `--accent-soft` + `--accent-soft-fg` | `colors.accentSoft` + `colors.accentSoftFg` | `#1B3935` on `#DCEBE6` | Border `#577E77` (**3.67:1**) | **10.14:1** | `>= 4.5:1` (AAA) |
| Warm clay chip/CTA | `--warm-soft` + `--warm-soft-fg` | `colors.warmSoft` + `colors.warmSoftFg` | `#5C2E23` on `#F3E1DA` | Border `#A66F60` | **8.87:1** | `>= 4.5:1` (AAA) |
| UI control border | `--border` | `colors.border` | `#857D73` | `#F0EEEA` / `#FFFFFF` / `#F8F7F4` | **3.50:1** / **4.06:1** / **3.79:1** | `>= 3.0:1` (AA) |
| Structural divider | `--border-subtle` | `colors.borderSubtle` | `#CFC7BC` | Decorative card/row divider | — | Non-interactive |
| Focus ring | `--focus-ring` | `colors.focusRing` | `#2F5D56` | `#F0EEEA` / `#FFFFFF` | **6.42:1** / **7.44:1** | `>= 3.0:1` (AA) |
| Status — Success | `--status-success-{bg,fg,border}` | `colors.status.success` | `#1B5138` on `#DEF0E6` | Solid `#FFFFFF` on `#1F6A47` (**6.56:1**) | **7.77:1** | `>= 4.5:1` (AAA) |
| Status — Warning | `--status-warning-{bg,fg,border}` | `colors.status.warning` | `#694509` on `#F9EBC8` | Solid `#FFFFFF` on `#8F5E0A` (**5.39:1**) | **7.23:1** | `>= 4.5:1` (AAA) |
| Status — Danger | `--status-danger-{bg,fg,border}` | `colors.status.danger` | `#8F261B` on `#FBE4E0` | Solid `#FFFFFF` on `#B42318` (**6.57:1**) | **7.02:1** | `>= 4.5:1` (AAA) |
| Status — Info | `--status-info-{bg,fg,border}` | `colors.status.info` | `#1D4B7A` on `#E0ECF8` | Solid `#FFFFFF` on `#1E56A0` (**7.26:1**) | **7.49:1** | `>= 4.5:1` (AAA) |

---

## Tier 3 Component Variants

| Component | Web classes (`globals.css`) | Mobile components (`mobile/src/components/ui/`) | Usage |
|---|---|---|---|
| **Buttons** | `.btn-primary`, `.btn-secondary`, `.btn-soft`, `.btn-warm`, `.btn-ghost`, `.btn-danger` | `<Button variant="primary \| secondary \| soft \| warm \| ghost \| danger" />` | One `primary` CTA per section; `secondary` for neutral bordered actions; `soft`/`warm` for tinted actions; `ghost` for low-emphasis actions; `danger` for destructive actions. Disabled states use explicit stone tokens (`#DDD8D0` / `#5A6865`) rather than muddy half-opacity fills. |
| **Chips** | `.chip`, `.chip-active` | `<Chip selected={...} />` | Filter bars, category pickers, day strips. Active chips pair `accent-soft` (`#DCEBE6`) with `accent-soft-fg` (`#1B3935`) and `accent-primary` (`#2F5D56`) border. |
| **Badges** | `.badge-sage`, `.badge-warm`, `.badge-neutral`, `.badge-success`, `.badge-warning`, `.badge-danger`, `.badge-info`, `getCategoryBadgeClasses()` | `<Badge tone="sage \| warm \| neutral \| success \| warning \| danger \| info" />` | Status pills, place tags, category labels. Counter badges use solid `accent-primary` or `status.danger.solid` with `#FFFFFF`. |
| **Inputs** | `.input`, `.label` | `<TextField />`, `<Label />` | Warm `#F8F7F4` input fill, `3.79:1` `#857D73` border, `#2F5D56` focus ring + `#FFFFFF` active surface. |
| **Tabs & Segmented** | `.tab-item` / `.tab-item-active`, `.segmented` / `.segmented-item` / `.segmented-item-active` | Workspace underline tabs + segmented view switcher | Active tab uses `accent-text` (`#28524C`) + `2px` `accent-primary` indicator; active segment uses `accent-primary` + `accent-primary-fg`. |
| **Cards & Modals** | `.card`, `Modal.tsx` | `<Card />`, sheet modals | `#FFFFFF` surface, `border-subtle` frame, warm pine-tinted low shadow, `rgba(23, 35, 32, 0.55)` modal scrim. |

---

## Automated Enforcement & Cross-Platform Parity

Contrast and cross-platform token alignment are mechanically enforced in CI:

- **Web (`frontend/src/__tests__/designTokens.contrast.test.ts`)**: Verifies all 53 `SEMANTIC_CONTRAST_PAIRS` against WCAG 2.1 AA thresholds and parses `frontend/src/app/globals.css` `:root` declarations to ensure CSS custom properties never drift from `frontend/src/lib/designTokens.ts`.
- **Mobile (`mobile/scripts/test-design-tokens-contrast.mjs`)**: Verifies all 53 `SEMANTIC_CONTRAST_PAIRS` in `mobile/src/theme/tokens.ts` and asserts `assert.deepEqual(mobileSemantic, webSemantic)` against `frontend/src/lib/designTokens.ts`.

Run both locally:

```sh
npm --prefix frontend test -- designTokens.contrast.test.ts
npm --prefix mobile run test:contrast
```
