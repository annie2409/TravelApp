# 0055 — Terraform CI/CD + GCS remote state

- **Date (UTC)**: 2026-12-05
- **PR / Commit**: (this PR)
- **Type**: infra
- **Affects**: infra | ci | docs

## Summary
Adds GitHub Actions Terraform workflow for `infra/**`: PR runs
`fmt -check`, `init`, `validate`, `plan`; merge to `main` runs
`apply -auto-approve`. Enables GCS remote state and documents WIF auth.

## Why
Local-only state is unsafe for CI apply. Staging deploy already uses
OIDC/WIF; Terraform needed the same pattern with a dedicated provider/SA
because the staging WIF provider is locked to `deploy.yml` on `main`.

## How
- `backend "gcs"` → `travel-app-505913-terraform-state` / `infra`
- `.github/workflows/terraform.yml` with `google-github-actions/auth`
- GitHub vars `GCP_TERRAFORM_WORKLOAD_IDENTITY_PROVIDER` +
  `GCP_TERRAFORM_SERVICE_ACCOUNT` (same pool as deploy)
- Docs in `docs/INFRA.md` / `CI_CD.md`

## Migration / Rollout
Bucket + WIF provider/SA provisioned out of band. Existing import state
pushed to GCS. First main apply may create Maps secret *shell* only.

## Follow-ups
Optional Supabase CI token; tighten TF SA to a custom role if needed.

## Architecture decisions
Separate WIF provider `terraform` (PR + main push) vs deploy `staging`.
No GitHub secrets for GCP TF auth. Auto-apply only after PR plan review.

## Edge cases
Do not destroy state bucket from this stack. Import-first; empty remote
state would recreate live secrets—always migrate/push known-good state.

## Sources
[`docs/INFRA.md`](../docs/INFRA.md) · [`.github/workflows/terraform.yml`](../.github/workflows/terraform.yml)
