# Infrastructure — GCP Deployment

Quick-start guide for WanderSync's GCP backend infrastructure.

---

## Architecture

```
┌────────────┐       ┌───────────────────┐       ┌─────────────────────┐       ┌──────────────────┐
│  Browser   │◄─────►│  Vercel (Next.js)  │◄─────►│ Cloud Run (Express) │◄─────►│ Cloud SQL (PG16) │
│            │ HTTPS │  Frontend (SSR)    │ HTTPS │ + Socket.io backend │  VPC  │  Private IP      │
└────────────┘       └───────────────────┘       └─────────────────────┘       └──────────────────┘
                                                          │
                                   Cloud Build ◄──── GitHub (push to main)
                                   Secret Manager ── DATABASE_URL, JWT_SECRET, GOOGLE_CLIENT_ID
                                   Artifact Registry ── Docker images (commit SHA tags)
```

## Prerequisites

| Tool | Version | Install |
|---|---|---|
| gcloud CLI | latest | `brew install google-cloud-sdk` |
| Terraform | ≥ 1.5 | `brew install terraform` |
| Docker | latest | [docker.com](https://docker.com) |
| GCP Project | billing enabled | [console.cloud.google.com](https://console.cloud.google.com) |

## First-Time Setup

```bash
# 1. Authenticate & set project
gcloud auth login
gcloud config set project YOUR_PROJECT_ID

# 2. Enable required APIs
gcloud services enable \
  run.googleapis.com \
  sqladmin.googleapis.com \
  cloudbuild.googleapis.com \
  secretmanager.googleapis.com \
  artifactregistry.googleapis.com \
  vpcaccess.googleapis.com

# 3. Provision infrastructure with Terraform
cd infra/
terraform init
terraform plan -var="project_id=YOUR_PROJECT_ID" -var="region=australia-southeast1"
terraform apply

# 4. Seed secrets (one-time)
echo -n "postgresql://..." | gcloud secrets create DATABASE_URL --data-file=-
echo -n "your-jwt-secret"  | gcloud secrets create JWT_SECRET --data-file=-

# 5. First deploy
cd scripts/
./deploy.sh
```

## Day-to-Day Operations

### Deploy Changes

```bash
# Option A: Automatic (push to main triggers Cloud Build)
git push origin main

# Option B: Manual
./scripts/deploy.sh
```

### View Logs

```bash
# Stream live logs
gcloud run services logs read wandersync-api \
  --region=australia-southeast1 --limit=100

# Or use Cloud Console
open https://console.cloud.google.com/run/detail/australia-southeast1/wandersync-api/logs
```

### Connect to Cloud SQL

```bash
# Via Cloud SQL Auth Proxy (recommended for local dev)
gcloud sql connect wandersync-db --user=postgres --quiet

# Or use the proxy for persistent connections
cloud-sql-proxy YOUR_PROJECT:australia-southeast1:wandersync-db
```

## Custom Domain Setup

1. **Verify domain ownership** in [Google Search Console](https://search.google.com/search-console)
2. **Create the Cloud Run domain mapping:**
   ```bash
   gcloud run domain-mappings create \
     --service=wandersync-api \
     --domain=api.yourdomain.com \
     --region=australia-southeast1
   ```
3. **Add DNS records** — copy the CNAME/A records from the output into your DNS provider
4. **Wait for SSL** — Cloud Run provisions a managed TLS cert (can take 15–30 min)
5. **Update Vercel** — set `NEXT_PUBLIC_API_URL=https://api.yourdomain.com` in Vercel env vars and redeploy

## Cost Breakdown

| Resource | Idle Cost/Month | Notes |
|---|---|---|
| Cloud Run | ~$0 | Pay-per-request; min-instances=0 |
| Cloud SQL (db-f1-micro) | ~$8–10 | Smallest instance, always on |
| Secret Manager | ~$0.06 | Per-secret per-version |
| Artifact Registry | ~$0.10/GB | Storage only |
| VPC Connector | ~$2–3 | Serverless VPC access |
| Cloud Build | Free tier | 120 min/day free |
| **Total (idle)** | **~$12–15** | |

## Troubleshooting

| Problem | Fix |
|---|---|
| `Cloud SQL connection refused` | Ensure VPC connector is attached and Cloud SQL has private IP enabled. Check `gcloud sql instances describe wandersync-db`. |
| `Permission denied` on deploy | Run `gcloud auth login` and verify IAM roles: `roles/run.admin`, `roles/cloudsql.client`, `roles/secretmanager.secretAccessor`. |
| `Container failed to start` | Check logs: `gcloud run services logs read wandersync-api --region=australia-southeast1`. Common: missing env vars or wrong `PORT`. |
| `502 Bad Gateway` after deploy | Container crashed on startup. Verify `DATABASE_URL` secret is correct and Cloud SQL instance is running. |
| Terraform state lock | Another `terraform apply` is running, or state is locked. Run `terraform force-unlock LOCK_ID` if stuck. |
| SSL cert pending for custom domain | Wait up to 30 min. Verify DNS records are correct with `dig api.yourdomain.com`. |
| Socket.io disconnections | Cloud Run defaults to 5-min request timeout. Extend with `--timeout=3600`. Use `max-instances=1` or add Redis adapter for sticky sessions. |
