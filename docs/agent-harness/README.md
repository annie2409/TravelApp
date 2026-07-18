# Agent Harness

Context: docs/agent-harness/README.md

This directory is the system of record for making WanderSync legible to coding agents. `AGENTS.md` stays the short entry point; this tree carries the deeper rules, playbooks, and research notes.

## Read Order

1. Start with `AGENTS.md`.
2. Read `.agents/read/README.md` for the session-start context map.
3. Read `.agents/read/project-map.md` and `.agents/read/recent-changes.md`.
4. Pull focused depth from `Architecture.md`, `PRODUCT_SPEC.md`, `CI_CD.md`, and this directory based on the task.
5. Before a PR, run `npm run agent:check`.

## Directory Contract

| Path | Purpose | Owner |
|---|---|---|
| `.agents/read/` | Small agent-facing context pack for every session. | Agents and maintainers |
| `.agents/read/recent-changes.md` | Generated summary of the latest 20 tracked changes. | `npm run agent:context` |
| `.agents/read/roles/` | Role briefs for builder, reviewer, and researcher agents. | Agents and maintainers |
| `docs/agent-harness/principles.md` | Durable operating principles for agent work. | Maintainers |
| `docs/agent-harness/automation-playbooks.md` | How to run refresh, review, and doc-gardening loops. | Maintainers |
| `docs/agent-harness/quality-score.md` | Lightweight quality ledger by repo area. | Maintainers |
| `docs/agent-harness/technical-debt.md` | Small cleanup queue for recurring harness gardening. | Maintainers |
| `docs/agent-harness/research-notes.md` | Sources and rationale behind this setup. | Maintainers |
| `scripts/update-agent-context.mjs` | Refreshes `.agents/read/recent-changes.md`. | Tooling |
| `scripts/check-agent-harness.mjs` | Verifies required harness files and freshness. | Tooling |

## Freshness Commands

```bash
npm run agent:context
npm run agent:check
```

`agent:context` tracks `origin/main` by default so feature branches can keep their local context stable while PR work is in flight. Use `AGENT_CONTEXT_REF=<ref>` or `--ref <ref>` when reviewing another branch.

## Maintenance Rules

- Keep `AGENTS.md` concise and navigational.
- Put durable agent knowledge in `.agents/read/` or `docs/agent-harness/`.
- Do not hand-edit `.agents/read/recent-changes.md`; refresh it with `npm run agent:context`.
- Prefer small mechanical checks over long prose rules when a rule can be verified.
- Prune stale context when adding new context.

## Automation Surfaces

- Local: `npm run agent:context` and `npm run agent:check`.
- CI: `.github/workflows/agent-harness.yml` runs the harness check when agent docs or scripts change.
- Recurring agent: use the prompt in `automation-playbooks.md` for periodic doc-gardening or recent-change refresh PRs.
