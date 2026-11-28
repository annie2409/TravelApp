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
| `.agents/read/recent-changes.md` | Generated summary of the 20 newest numbered changelog entries. | `npm run agent:context` |
| `.agents/read/roles/` | Role briefs for builder, reviewer, and researcher agents. | Agents and maintainers |
| `docs/agent-harness/principles.md` | Durable operating principles for agent work. | Maintainers |
| `docs/agent-harness/automation-playbooks.md` | How to run refresh, review, and doc-gardening loops. | Maintainers |
| `docs/agent-harness/quality-score.md` | Lightweight quality ledger by repo area. | Maintainers |
| `docs/agent-harness/technical-debt.md` | Small cleanup queue for recurring harness gardening. | Maintainers |
| `docs/agent-harness/research-notes.md` | Sources and rationale behind this setup. | Maintainers |
| `scripts/record-merged-pr.mjs`, `scripts/publish-agent-context.sh` | Record a merged PR and publish its entry, index and digest together. | Post-merge workflow |
| `scripts/update-agent-context.mjs` | Refreshes `.agents/read/recent-changes.md`. | Tooling |
| `scripts/check-agent-harness.mjs` | Verifies required harness files and freshness. | Tooling |

## Freshness Commands

```bash
npm run agent:context
npm run agent:check
```

`agent:context` reads numbered entries from the working tree, including an entry being prepared locally. To generate from a committed snapshot, use `npm run agent:context -- --ref origin/main` or set `AGENT_CONTEXT_REF`. The digest depends on the journal contents. Committing the generated file does not make it stale.

## Maintenance Rules

- Keep `AGENTS.md` concise and navigational.
- Put durable agent knowledge in `.agents/read/` or `docs/agent-harness/`.
- Do not hand-edit `.agents/read/recent-changes.md`; refresh it with `npm run agent:context`.
- Prefer small mechanical checks over long prose rules when a rule can be verified.
- Prune stale context when adding new context.

## Automation Surfaces

- Local: `npm run agent:context` and `npm run agent:check`.
- CI: `.github/workflows/agent-harness.yml` tests the recorder and checks generated context on all PRs to `main` and on selected main pushes.
- After a PR merges into `main`, the merge workflow records it in the journal and refreshes the digest. See the [automation playbook](./automation-playbooks.md).
