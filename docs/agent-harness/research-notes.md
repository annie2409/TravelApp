# Harness Research Notes

Context: docs/agent-harness/research-notes.md

## Sources Reviewed

- [OpenAI: Harness engineering](https://openai.com/index/harness-engineering/) - recommends repository knowledge as the system of record, a short `AGENTS.md` as the map, structured docs for deeper context, mechanical freshness checks, and recurring doc-gardening.
- [Atlassian ml-feature-store docs/llm](https://bitbucket.org/atlassian/ml-feature-store/src/master/docs/llm/README.md) - uses an LLM-focused docs tree, context headers, reference indexes, setup scripts, semantic search collections, and re-index instructions after doc/source changes.
- [Atlassian ml-feature-store pipeline](https://bitbucket.org/atlassian/ml-feature-store/src/master/bitbucket-pipelines.yml) - includes generated LLM documentation steps that create patch artifacts and best-effort commit-back behavior.
- [AXI](https://github.com/kunchenguid/axi) - keeps agent instructions short, points to benchmark harnesses, and single-sources principles so generated docs can be checked for drift.
- [gnhf](https://github.com/kunchenguid/gnhf) - shows the value of isolated worktrees, per-run notes, structured agent output, and small committed iterations for long-running agent loops.
- [no-mistakes](https://github.com/kunchenguid/no-mistakes) - demonstrates a disposable-worktree gate with review, test, docs, lint, push, PR, and CI stages before code reaches the real remote.
- [firstmate](https://github.com/kunchenguid/firstmate) - uses role-specific delegation, session-start digests, durable local state, and strict escalation boundaries.
- [lavish-axi](https://github.com/kunchenguid/lavish-axi) - pairs agent-facing skills with freshness checks so generated skill content cannot drift silently.

## Adopted For WanderSync

- `AGENTS.md` remains the entry map, while `docs/agent-harness/` and `.agents/read/` hold deeper context.
- Recent history is generated from git with `npm run agent:context` instead of maintained by hand.
- `npm run agent:check` verifies the harness files and generated recent-change context.
- Role briefs live under `.agents/read/roles/` so builders, reviewers, and researchers can start from different prompts.
- The harness avoids external services in its core loop. Search indexes, richer dashboards, or autonomous PR gates can be added later.

## Deferred

- Semantic code index setup like QMD. This repo is small enough for `rg` plus the generated project map today.
- Disposable-worktree PR gates like no-mistakes. GitHub CI already covers the current project scale.
- A full fleet manager like firstmate. Subagents are useful for research and review, but WanderSync does not need a standing multi-agent control plane yet.
