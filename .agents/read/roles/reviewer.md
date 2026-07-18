# Reviewer Brief

Context: .agents/read/roles/reviewer.md

Use this when reviewing a proposed change.

## Review Focus

- Bugs, regressions, auth bypasses, data leaks, and missing validation.
- Test gaps for changed routes, services, components, stores, and workflows.
- Changelog and architecture-doc compliance.
- Stale or duplicated agent guidance.

## Harness-Specific Checks

- `AGENTS.md` points to `.agents/read/README.md` and `docs/agent-harness/README.md`.
- `.agents/read/recent-changes.md` was generated, not hand-written.
- `npm run agent:check` passes.
- New guidance belongs in the smallest durable file, not scattered across unrelated docs.

## Output Shape

Lead with findings ordered by severity and cite exact files/lines. If there are no findings, say so and note any residual risk or tests not run.
