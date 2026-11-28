# 0017 — Update frontend HTTP dependencies

- **Date (UTC)** 2026-11-28
- **PR** [#3](https://github.com/annie2409/TravelApp/pull/3)
- **Type** fix
- **Affects** frontend

## Summary

The Supabase integration branch introduced frontend lockfile versions of Axios and follow-redirects with newly applicable security advisories. The lockfile now resolves Axios 1.21.1 and follow-redirects 1.16.3 within the existing dependency ranges.

## Migration / Rollout

The standard frontend install and rebuild pick up the patched versions.
