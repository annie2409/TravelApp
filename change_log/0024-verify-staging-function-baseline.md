# 0024 — Recognize the verified SQL Editor migration baseline

- **Date (UTC)** 2026-11-28
- **Type** fix
- **Affects** staging release and database migration history

## Summary

The shared staging database was populated in the Supabase SQL Editor. Its stored routine text differed from the scripts used to build the CI reference database, so the first automated release stopped during read-only verification.

## Why

The team needs CLI migration history to preserve existing trips and continue deploying from `main`. Replaying old migrations would put that data at risk.

## Architecture decisions

Compare the complete function catalog with a pair of reviewed SHA-256 fingerprints for historical prefix `20261117090000`. The live database and migration reference have the same 15 routine owners, definition wrappers and executable tokens. Differences are limited to whitespace and one omitted comment. The hosted routines stay in place.

## Edge cases

Any other change to a routine or another catalog group blocks reconciliation. The recording transaction rechecks the exact observed schema before inserting historical versions. A retry verifies the existing history.

## Verification

The read-only staging comparison identified functions as the sole difference. PostgreSQL tokenization compared each function body, preserving quoted content. Regression tests cover the reviewed pair, changed hashes, other schema drift and the transaction's exact recheck.

## Sources

[.agents/read/recent-changes.md](https://github.com/annie2409/TravelApp/blob/6a6b2d54c485ce6df06f621485fc65953fd5134f/.agents/read/recent-changes.md) · [CI&#95;CD.md](https://github.com/annie2409/TravelApp/blob/6a6b2d54c485ce6df06f621485fc65953fd5134f/CI_CD.md) · [scripts/staging/baseline.py](https://github.com/annie2409/TravelApp/blob/6a6b2d54c485ce6df06f621485fc65953fd5134f/scripts/staging/baseline.py)

<!-- merged-pr:11 -->
- **Merged at** 2026-11-28T09:37:54.000Z
- **Source** [PR #11](https://github.com/annie2409/TravelApp/pull/11) · [merge commit](https://github.com/annie2409/TravelApp/commit/6a6b2d54c485ce6df06f621485fc65953fd5134f)
