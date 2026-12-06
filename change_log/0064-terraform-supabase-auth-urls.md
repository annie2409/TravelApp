# 0064 — Terraform manages Supabase Auth URLs

- **Date (UTC)**: 2026-12-06
- **PR / Commit**: (this PR)
- **Type**: infra
- **Affects**: infra | ci | docs

## Summary
Terraform now owns the Supabase Auth Site URL and Redirect URLs of project
`sbechhqaapdxqutrjtqt`. `enable_supabase` defaults to true, the live settings
are adopted with an `import` block, and CI refuses to apply a plan that would
remove a live redirect URL or change the Site URL.

## Why
Redirect URLs were edited by hand in the dashboard while the list in code
drifted (it lacked `wandersync.hobi.com.au` and listed a localhost URL that was
not live). Applying that list would have deleted a working redirect.

## How
- `infra/supabase.tf`: `import` block + `supabase_settings.auth`, which sends
  only `site_url` and `uri_allow_list`
- `infra/variables.tf`: redirect list mirrors the four live URLs
- Token from `SUPABASE_ACCESS_TOKEN` (Actions secret), not a Terraform
  variable, so it never lands in the uploaded plan file
- `infra/scripts/supabase-auth-plan-guard.sh` runs after every plan
- `.github/workflows/terraform.yml`: fails early when the secret is missing

## Migration / Rollout
Add the Actions secret `SUPABASE_ACCESS_TOKEN` before merging. The first plan
reads `1 to import, 0 to add, 1 to change`; the guard must report `unchanged`.
Edit redirect URLs in `infra/variables.tf` from now on.

## Architecture decisions
Import instead of create, so the plan compares code with the live values.
Unmanaged auth settings stay in the dashboard. A missing token fails the run
instead of skipping Supabase.

## Edge cases
A URL added only in the dashboard is removed by the next apply unless the
guard stops it. Intended removals need the Actions variable
`SUPABASE_AUTH_ALLOW_DESTRUCTIVE=true`.

## Sources
[`docs/INFRA.md`](../docs/INFRA.md#supabase-auth-urls) · [`infra/supabase.tf`](../infra/supabase.tf)
