# Automation Playbooks

Context: docs/agent-harness/automation-playbooks.md

Use these playbooks when setting up recurring or agent-driven work around repository context.

## Recent Change Refresh

Purpose: keep `.agents/read/recent-changes.md` aligned with the latest 20 non-context-only commits on the tracked ref.

Commands:

```bash
npm run agent:context
npm run agent:check
```

Suggested recurring-agent prompt:

```text
Refresh WanderSync agent context. Run npm run agent:context and npm run agent:check. If the generated recent-change context differs, create a small branch and PR that contains only the refreshed context and a concise changelog entry if the change is notable. Summarize the newest commits and any harness drift you found.
```

Default cadence: weekly, or after large merges to `main`.

## PR Self-Review Loop

Purpose: make each agent-authored PR easier to review.

Steps:

1. Read `.agents/read/README.md`.
2. Run targeted tests for changed backend or frontend code.
3. Run `npm run agent:check` when harness files changed.
4. Review the diff for user-safe errors, auth boundaries, Socket.io authorization, Prisma client usage, and changelog compliance.
5. Put the changelog entry path in the PR description.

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
- Merging PRs.
- Making product-scope decisions not already captured in `PRODUCT_SPEC.md`.
