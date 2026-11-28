# 0020 — Record merged PRs and generate context from the journal

- **Date (UTC)** 2026-11-28
- **Type** infra
- **Affects** changelog, agent context and CI

## Summary

Every PR merged into main gets a numbered record. The PR template prompts authors to document the purpose, architecture decisions, edge cases and verification results while reviewers can still check them.

## Why

The previous digest tracked commit history. Recording a merge or regenerating the digest could change the commit SHA and immediately make a verified digest stale.

## Architecture decisions

The numbered journal is the source of truth. The writer preserves authored entries or creates a record from the merged PR and its changed paths. The briefing reads the 20 most recent entries. Its contents depend on the journal, so committing the briefing does not invalidate it.

## Edge cases

Rerunning the same merge reuses its existing record. If another PR lands during publication, the writer retries from the new main tip. Missing rationale is marked as undocumented.

## Verification

Run `npm run agent:context` followed by `npm run agent:check` to regenerate and verify local context. [Merge and retry behavior](../docs/agent-harness/automation-playbooks.md).

## Sources

[.agents/read/README.md](https://github.com/annie2409/TravelApp/blob/5d398932c4279a1e101c39b41de9e9411ac884bb/.agents/read/README.md) · [.agents/read/project-map.md](https://github.com/annie2409/TravelApp/blob/5d398932c4279a1e101c39b41de9e9411ac884bb/.agents/read/project-map.md) · [.agents/read/recent-changes.md](https://github.com/annie2409/TravelApp/blob/5d398932c4279a1e101c39b41de9e9411ac884bb/.agents/read/recent-changes.md)

<!-- merged-pr:5 -->
- **Merged at** 2026-11-28T04:35:46.000Z
- **Source** [PR #5](https://github.com/annie2409/TravelApp/pull/5) · [merge commit](https://github.com/annie2409/TravelApp/commit/5d398932c4279a1e101c39b41de9e9411ac884bb)
