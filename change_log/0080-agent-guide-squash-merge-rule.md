# 0080 — Codify automatic squash-and-merge PR workflow rule

- **Date (UTC)**: 2026-12-12
- **PR / Commit**: `cursor/agent-guide-squash-merge`
- **Type**: docs
- **Affects**: docs | infra

## Summary

Codified the repository-wide PR merge workflow in `AGENTS.md`, `.agents/read/`, and `docs/agent-harness/`: agents must sync/rebase onto `origin/main`, pass all required local and deployment checks, and automatically squash-and-merge (`--squash --delete-branch`) onto `main` without waiting for manual merge confirmation each time.

## Why

Leaving verified PRs open awaiting routine merge confirmation slowed parallel iteration and created unnecessary rebase churn across concurrent branches.

## How

- Added `Pull request and merge workflow (mandatory)` to `AGENTS.md` covering `origin/main` rebase/sync, required verification, zero-bypass check enforcement (with explicit documentation when hosted GitHub Actions fail at 0 steps due to billing limits), and automatic `--squash --delete-branch` merges.
- Aligned hand-authored workflow guides in `.agents/read/README.md`, `.agents/read/project-map.md`, `.agents/read/roles/builder.md`, `docs/agent-harness/automation-playbooks.md`, and `docs/agent-harness/principles.md`.

## Migration / Rollout

None. Applies immediately to all repository PR workflows.
