# 0010 — GCP Backend Deployment

- **Date (UTC)**: 2026-08-18
- **PR / Commit**: TBD
- **Type**: infra
- **Affects**: backend | infra | docs

## Summary

Migrated the WanderSync backend from a local/generic deployment target to
**Google Cloud Run** (australia-southeast1) backed by **Cloud SQL PostgreSQL 16**.
Infrastructure is fully codified in Terraform (`infra/`) with automated deploys
via Cloud Build and GitHub Actions OIDC integration.

## Why

The project needed a production-grade, low-cost hosting solution with managed
SSL, auto-scaling, and minimal ops overhead. Cloud Run's pay-per-request model
keeps idle costs at ~$12–15/month while supporting long-lived WebSocket
connections required by Socket.io.

## How

- **Terraform IaC** (`infra/`): provisions Cloud Run service, Cloud SQL
  instance, VPC connector, Artifact Registry, Secret Manager secrets, and
  Cloud Build trigger.
- **`scripts/deploy.sh`**: one-command build-and-deploy automation (Docker
  build → push to Artifact Registry → deploy to Cloud Run).
- **GitHub Actions** (`deploy.yml`): wired to GCP via Workload Identity
  Federation (OIDC) — no long-lived service-account keys.
- **Secret Manager**: stores `DATABASE_URL`, `JWT_SECRET`, and
  `GOOGLE_CLIENT_ID`; injected as env vars at runtime.
- **Custom domain**: Cloud Run domain mapping with managed TLS.

## Migration / Rollout

1. Enable required GCP APIs (`run`, `sqladmin`, `cloudbuild`, `secretmanager`,
   `artifactregistry`, `vpcaccess`).
2. Run `terraform init && terraform apply` in `infra/`.
3. Seed secrets via `gcloud secrets create`.
4. Run `./scripts/deploy.sh` for the first deployment.
5. Update Vercel `NEXT_PUBLIC_API_URL` to the new Cloud Run URL.

## Follow-ups

- Add Redis adapter for horizontal Socket.io scaling.
- Configure Cloud SQL automated backups and point-in-time recovery.
- Add staging environment with separate Terraform workspace.
- Set up uptime monitoring and alerting via Cloud Monitoring.
