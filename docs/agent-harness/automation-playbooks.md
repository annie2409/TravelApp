# Automation Playbooks

Context: docs/agent-harness/automation-playbooks.md

Use these playbooks when setting up recurring or agent-driven work around repository context.

## Record a merged PR

PR authors record the purpose, architecture decisions, edge cases and verification results in the PR description. For a meaningful change, include and link a numbered changelog entry during review. Once the PR merges into `main`, the workflow preserves authored entries. If it needs to create an entry, it uses the reviewed description and changed paths and identifies missing evidence.

The write happens after merge. A retry for the same PR reuses its record. If another merge advances `main` before the push, the writer retries against the latest tip without force-pushing. After a failed write, inspect the workflow log and rerun the failed merge workflow. A second PR for the same record is unnecessary.

## Refresh the local digest

Run these commands after editing a numbered entry:

```bash
npm run agent:context
npm run agent:check
```

The generator reads the 20 newest numbered entries in the working tree. Use `npm run agent:context -- --ref <ref>` or `AGENT_CONTEXT_REF=<ref>` to render entries from a specific Git ref.

## PR Self-Review and Squash-Merge Loop

Purpose: keep every agent-authored PR verified, rebased, and landed cleanly onto `main`.

Steps:

1. Read `.agents/read/README.md`.
2. Sync/rebase the PR branch onto the latest `origin/main`. If `origin/main` advanced and claimed your `change_log/NNNN-*.md` ID, bump the entry number and index row.
3. Run `npm run agent:context && npm run agent:check`, plus required `frontend` / `mobile` typecheck, lint, test, and build checks (and local SQL tests if `supabase/` changed).
4. Review the diff for user-safe errors, auth boundaries, private Realtime channel policies, database grants, and changelog compliance.
5. Review the PR description for rationale, architecture decisions, edge cases, and verification evidence. Link any authored journal entries.
6. Never bypass or ignore failing code or Vercel/deployment checks — fix legitimate failures first. If hosted GitHub Actions jobs fail at 0 steps solely due to account billing/spending limits while all local checks pass, document that in the PR verification summary.
7. Once synced with `origin/main` and verified green, **always squash and merge** (`gh pr merge --squash --delete-branch`) onto `main` automatically without waiting for manual merge confirmation each time.

## Subagent Research Loop

Purpose: gather parallel input without mixing responsibilities.

Use three bounded roles when the task is broad:

- Researcher: compares external sources and returns cited recommendations.
- Codebase scout: maps existing repository conventions and gaps.
- Reviewer: inspects the proposed harness or diff for omissions and stale assumptions.

Do not give multiple agents write access to the same files unless the work is deliberately staged.

## Doc Gardening

Purpose: prevent context rot.

Checklist:

- Remove duplicated rules from `AGENTS.md` when a deeper doc owns them.
- Update `.agents/read/project-map.md` when topology or workflows change.
- Refresh `.agents/read/recent-changes.md`.
- Run `npm run agent:check`.
- Open a targeted PR with only doc/harness changes.

## Escalation Boundaries

Automations should pause for humans before:

- Deleting or rewriting git history.
- Changing secrets, auth policy, or production deployment behavior.
- Adding new paid services or external dependencies.
- Bypassing failing code, test, or deployment checks.
- Making product-scope decisions not already captured in `PRODUCT_SPEC.md`.
