# Agent Harness Principles

Context: docs/agent-harness/principles.md

## 1. Map First

`AGENTS.md` is a table of contents, not a manual. It should point agents to the smallest relevant source of truth and avoid repeating code, architecture, or product detail that already lives elsewhere.

## 2. Progressive Disclosure

Every session should start with a small context pack: `.agents/read/README.md`, `.agents/read/project-map.md`, and `.agents/read/recent-changes.md`. Agents should open deeper docs only when the task needs them.

## 3. Repo-Local Truth

If a guideline matters to future work, encode it in the repository as markdown, code, schema, tests, or workflow config. External chat, memory, and one-off instructions are useful only after they become discoverable here.

## 4. Executable Freshness

Important context needs a command that can refresh it or check it. For this harness, `npm run agent:context` regenerates recent changes and `npm run agent:check` verifies the context pack.

## 5. Thin Boundaries, Strong Invariants

Keep the existing WanderSync architecture intact: Zod at request boundaries, thin Express routes, service-owned business logic, one Prisma client, authorized Socket.io events, flat Zustand stores, and Tailwind-first UI.

## 6. Role-Specific Reading

Different agents need different entry points. Builders read implementation maps, reviewers read risk and verification prompts, and researchers read source/rationale notes before recommending changes.

## 7. Human Judgment Stays Visible

Automations can refresh context, run checks, and propose PRs. They should escalate decisions that change product direction, security posture, secrets, destructive git operations, billing, or production deploy behavior.

## 8. Continuous Garbage Collection

When a rule becomes stale, either remove it or promote it into tooling. Harness docs should be curated, cross-linked, and shorter after maintenance whenever possible.
