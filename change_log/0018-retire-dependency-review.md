# 0018 — Retire unsupported GitHub Dependency Review

- **Date (UTC)** 2026-11-28
- **PR** [#3](https://github.com/annie2409/TravelApp/pull/3)
- **Type** infra
- **Affects** CI

## Summary

GitHub rejected the dependency review action before it could inspect any packages in this private repository. Removing its pull-request workflow eliminates that persistent CI failure.

## Dependency checks

The backend and frontend security jobs run npm audit and Trivy. Reviewers can inspect package and lockfile changes for newly introduced advisories and license changes.
