# 0054 — Terraform infra scaffold (Cloud Run + Cloudflare edge)

- **Date (UTC)**: 2026-12-05
- **PR / Commit**: (this PR)
- **Type**: infra
- **Affects**: infra | docs

## Summary
Adds Terraform IaC for the reel-to-pose backend deployment path and edge route:
Cloud Run service, runtime service account, Artifact Registry repository,
Secret Manager runtime secret injection, optional Cloudflare DNS/rate-limit
management, plus CI checks (`terraform fmt -check`, `terraform validate`).

## Why
Operators need import-first infrastructure as code for backend + edge resources
without committing secret values or changing existing staging behavior.

## How
- Added Cloudflare provider and optional edge resources (`cloudflare_record`,
  `cloudflare_ruleset`) gated by inputs.
- Added `reel_to_pose.tf` for Cloud Run + Artifact Registry + runtime SA.
- Injected runtime secrets from Secret Manager (`latest` version refs) into
  Cloud Run env without storing secret values.
- Expanded runbooks (`infra/README.md`, `docs/INFRA.md`) for auth, backend
  state choices, import/adoption, plan/apply, and secret rotation.
- Added CI workflow `.github/workflows/terraform.yml`.

## Migration / Rollout
`cd infra && terraform init && ./import.sh && terraform plan`, then apply only
after review. Import existing Cloud Run/Artifact Registry/runtime SA where
already present. Cloudflare import is manual by record/ruleset id when
adopting pre-existing edge config.

## Follow-ups
Enable GCS remote state in `infra/versions.tf` when multiple operators will
apply. Keep Supabase provider optional and PAT-based.

## Architecture decisions
Local state by default with optional GCS migration. Secret payloads stay out of
Terraform; only resource shells and IAM are managed. Cloudflare edge resources
are optional/gated to avoid forced management where not yet adopted.

## Edge cases
Without import, Terraform may attempt to recreate live resources; import first.
Cloudflare resources stay disabled unless zone, hostname, and token are set.
`prevent_destroy` guards secret resources from accidental deletion.

## Sources
[`docs/INFRA.md`](../docs/INFRA.md) · [`infra/`](../infra/) ·
[`infra/reel_to_pose.tf`](../infra/reel_to_pose.tf)
