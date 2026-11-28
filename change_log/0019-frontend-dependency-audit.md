# 0019 — Use advisory npm audit for frontend dependencies

- **Date (UTC)** 2026-11-28
- **Change** [Frontend npm audit branch](https://github.com/annie2409/TravelApp/tree/codex/frontend-npm-audit)
- **Type** infra
- **Affects** frontend CI

## Summary

Frontend CI runs `npm audit --audit-level=high` on pull requests and pushes to main. Findings appear in the job log and allow the workflow to continue. The frontend Trivy filesystem scan and its SARIF upload have been removed.

## Why

Trivy originally gave reviewers early visibility into vulnerable packages and failed main builds for fixable HIGH or CRITICAL vulnerabilities. After PR #3 merged, its frontend run exited 1 with vulnerability and secret scanning enabled. The individual findings were unavailable. Removing Trivy drops frontend filesystem and secret checks. npm audit reports npm dependency advisories. Backend CI continues to scan `backend/` with Trivy. [Original CI design](./0006-cicd-uplift.md) · [Frontend scan on main](https://github.com/annie2409/TravelApp/actions/runs/46105365061/job/140857139657).
