# 0054 — Terraform infra scaffold (GCP + optional Supabase)

- **Date (UTC)**: 2026-12-05
- **PR / Commit**: (this PR)
- **Type**: infra
- **Affects**: infra | docs

## Summary
Adds `infra/` Terraform to adopt GCP project `travel-app-505913` APIs,
Secret Manager secret *shells*, and App Hosting secret IAM. Optional
Supabase Auth URL settings; SQL migrations remain schema SoT. Docs cover
local state and optional GCS backend. No secret values in git.

## Why
Staging secrets and IAM already exist in console; operators need
import-first IaC without recreating or destroying live App Hosting.

## How
- `google_project_service` with `disable_on_destroy = false`
- `google_secret_manager_secret` + `prevent_destroy` / ignore labels
- IAM members for App Hosting compute + service agent
- `import.sh`, `docs/INFRA.md`, Architecture/README/LOCAL_DEV links

## Migration / Rollout
`cd infra && terraform init && ./import.sh && terraform plan`. Apply only
after review. Do not `terraform destroy`. Create Maps secret shell if
missing; add versions via `gcloud` / `env:pull --seed-from-local`.

## Follow-ups
Optional GCS remote state bucket; enable Supabase TF after PAT + import;
store Maps browser key version when ready.

## Architecture decisions
Local TF state by default. Secret *resources* only — versions out of
band. Supabase provider off unless `enable_supabase` + token. App Hosting
backend still Firebase/CI, not TF.

## Edge cases
Re-apply without import would try to recreate existing secrets/IAM —
always import first. Empty Supabase token uses a non-API placeholder so
GCP-only plan works. `prevent_destroy` blocks accidental secret deletes.

## Sources
[`docs/INFRA.md`](../docs/INFRA.md) · [`infra/`](../infra/) ·
[`Architecture.md`](../Architecture.md)

## Sources

[.agents/read/recent-changes.md](https://github.com/annie2409/TravelApp/blob/2a3dcef9a39177207cdeba5bc2539987f1b1f974/.agents/read/recent-changes.md) · [.gitignore](https://github.com/annie2409/TravelApp/blob/2a3dcef9a39177207cdeba5bc2539987f1b1f974/.gitignore) · [AGENTS.md](https://github.com/annie2409/TravelApp/blob/2a3dcef9a39177207cdeba5bc2539987f1b1f974/AGENTS.md)

<!-- merged-pr:40 -->
- **Merged at** 2026-12-05T04:57:48.000Z
- **Source** [PR #40](https://github.com/annie2409/TravelApp/pull/40) · [merge commit](https://github.com/annie2409/TravelApp/commit/2a3dcef9a39177207cdeba5bc2539987f1b1f974)
