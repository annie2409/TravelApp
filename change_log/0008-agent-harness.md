# 0008 - Agent harness context pack

- **Date (UTC)**: 2026-07-18
- **PR / Commit**: Pending PR
- **Type**: infra / docs
- **Affects**: all

## Summary

Added a repo-local agent harness so future agents can start from a small context pack, understand role-specific guidance, and refresh the last 20 tracked code changes without hand-editing docs.

## Why

The project had a strong `AGENTS.md`, but no deeper agent-readable context tree or mechanical freshness check. The new harness follows research-backed patterns: short entry maps, repository-local knowledge, generated context, and CI checks.

## How

- Added `.agents/read/` with project map, generated recent changes, and builder/researcher/reviewer briefs.
- Added `docs/agent-harness/` with principles, automation playbooks, quality/debt ledgers, and research notes.
- Added `scripts/update-agent-context.mjs` and `scripts/check-agent-harness.mjs`.
- Added root `agent:*` npm scripts, PR template, and an Agent Harness GitHub Actions workflow.

## Migration / Rollout

Run `npm run agent:context` after notable merges and `npm run agent:check` before harness PRs.

## Follow-ups

- Consider a scheduled doc-gardening automation once this workflow lands.
