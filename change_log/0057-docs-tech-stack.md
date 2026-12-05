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

## Sources

[.agents/read/recent-changes.md](https://github.com/annie2409/TravelApp/blob/06e3ab92d4ae94d394d67997db64f4db8cc88176/.agents/read/recent-changes.md) · [Architecture.md](https://github.com/annie2409/TravelApp/blob/06e3ab92d4ae94d394d67997db64f4db8cc88176/Architecture.md) · [README.md](https://github.com/annie2409/TravelApp/blob/06e3ab92d4ae94d394d67997db64f4db8cc88176/README.md)

<!-- merged-pr:43 -->
- **Merged at** 2026-12-05T21:50:03.000Z
- **Source** [PR #43](https://github.com/annie2409/TravelApp/pull/43) · [merge commit](https://github.com/annie2409/TravelApp/commit/06e3ab92d4ae94d394d67997db64f4db8cc88176)
