# 0057 — Docs: complete tech stack

- **Date (UTC)**: 2026-12-05
- **PR / Commit**: (this PR)
- **Type**: docs
- **Affects**: docs

## Summary
Adds `docs/TECH_STACK.md`: high-level system overview with Mermaid
diagrams, then subsections for clients, backend boundary, Supabase data,
AI/media, Terraform/CI/CD, and testing. Links from Architecture, README,
LOCAL_DEV, and INFRA. Documents only products present on `main`.

## Why
New engineers need one accurate stack map; Architecture.md alone mixes
behavior with inventory and lacked diagrams.

## How
- Inventory from `package.json`, `infra/`, workflows, App Hosting YAML
- Explicitly excludes Cloudflare/Vercel/Express (not on current main)
- Changelog index + doc cross-links

## Migration / Rollout
Docs only.

## Follow-ups
None.

## Architecture decisions
Dedicated TECH_STACK.md instead of bloating Architecture.md; Architecture
keeps behavioral design and points to the inventory.

## Edge cases
Terraform CI is plan-on-PR / apply-on-main (not fmt-only). Playwright
includes mobile-layout viewport tests for the web app.

## Sources
[`docs/TECH_STACK.md`](../docs/TECH_STACK.md) · [`Architecture.md`](../Architecture.md)
