# Infrastructure (Terraform)

WanderSync staging runs on **GCP project `travel-app-505913`** (Firebase App
Hosting + Secret Manager) and **Supabase project `sbechhqaapdxqutrjtqt`**.
Application schema lives in [`supabase/migrations/`](../supabase/migrations/).
This guide covers the Terraform scaffold under [`infra/`](../infra/).

**Do not put secret values in git.** **Do not `terraform destroy` staging.**

## What Terraform owns

| Area | Managed? | Notes |
|---|---|---|
| Required GCP APIs | Yes | `disable_on_destroy = false` |
| Secret Manager secret *shells* | Yes | Names only; versions via `gcloud` / `env:pull` |
| App Hosting → secret IAM | Yes | Accessor / viewer / version manager |
| Firebase App Hosting backend | No | Created in Firebase console / CI deploy |
| Supabase schema / RLS | No | SQL migrations |
| Supabase Auth URLs | Optional | `enable_supabase=true` + PAT |
| Terraform remote state bucket | Out of band | `gs://travel-app-505913-terraform-state` (gcloud) |

Secret names (shells):

- App Hosting: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `YOUTUBE_DATA_API_KEY`, `GEMINI_API_KEY`
- Local / mobile helpers: `EXPO_PUBLIC_WEB_ORIGIN`, `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`

## Smart sequence opening hours

Terraform tracks `places.googleapis.com`. Firebase App Hosting sets `PLACES_QUOTA_PROJECT` at runtime and uses its compute service account with a short-lived OAuth token. The operator-managed `travelPlaceHoursConsumer` project role grants this account only `serviceusage.services.use` for API consumption. The Terraform automation account does not manage project IAM. Local development can supply a server-only `GOOGLE_PLACES_SERVER_API_KEY` for the existing Places integration. Never use the Android key on the server.

The `reserve_place_hours` RPC caps this feature at 24 distinct IDs per action, 60 attempts per user per day, and 900 attempts across the app per calendar month. Usage resets on Pacific time. Reservations include failed attempts. Only private daily counts are stored. For actual charges, check Google Cloud Billing for **Places API Place Details Enterprise** across all projects on the same billing account. The [pricing table](https://developers.google.com/maps/billing-and-pricing/pricing) and [billing overview](https://developers.google.com/maps/billing-and-pricing/overview) describe the allowance. Other consumers can use the same allowance.

## Prerequisites

```sh
# Terraform >= 1.5, gcloud SDK
gcloud auth login
gcloud config set project travel-app-505913
gcloud auth application-default login
```

IAM needed: enable services, manage Secret Manager, set secret IAM bindings,
and read/write objects in the Terraform state bucket.

## Init / import / plan / apply

```sh
cd infra
terraform init
chmod +x ./import.sh && ./import.sh   # adopt live APIs, secrets, IAM
terraform plan                        # expect empty, or Maps secret create
terraform apply                       # only after reviewing the plan
```

`import.sh` skips addresses already in state. The Maps browser key secret may
not exist yet — apply creates an empty shell; add a version separately.

Populate or rotate values (never through `.tf` files):

```sh
# repo root
npm run env:pull -- --seed-from-local
# or
printf '%s' "$VALUE" | gcloud secrets versions add SECRET_NAME --project=travel-app-505913 --data-file=-
```

Local env files: [`LOCAL_DEV.md`](./LOCAL_DEV.md) · `npm run env:pull`.

## Backend state (GCS)

Remote state is **required** for CI apply and multi-operator use:

| Setting | Value |
|---|---|
| Bucket | `travel-app-505913-terraform-state` |
| Prefix | `infra` |
| Location | `asia-southeast1` |
| Versioning | on |
| Config | [`infra/versions.tf`](../infra/versions.tf) `backend "gcs"` |

If the bucket is missing (bootstrap only):

```sh
gcloud storage buckets create gs://travel-app-505913-terraform-state \
  --project=travel-app-505913 \
  --location=asia-southeast1 \
  --uniform-bucket-level-access \
  --public-access-prevention
gcloud storage buckets update gs://travel-app-505913-terraform-state --versioning
```

Then `cd infra && terraform init` (use `-migrate-state` only when moving an
existing local `terraform.tfstate`). Prefer **import-first**; never destroy
staging to “fix” state.

Do not commit state files or `*.tfvars` that contain tokens.

## CI/CD (GitHub Actions)

Workflow: [`.github/workflows/terraform.yml`](../.github/workflows/terraform.yml)

| Event | Paths | Actions |
|---|---|---|
| PR → `main` | `infra/**`, workflow file | `fmt -check`, `init`, `validate`, `plan` (no apply) |
| Push → `main` | same | `fmt -check`, `init`, `validate`, `plan`, `apply -auto-approve` |

Auth matches App Hosting deploy style: **Workload Identity Federation**
(`google-github-actions/auth`) with `id-token: write`. Staging deploy still
uses the `staging` WIF provider + deploy SA; Terraform uses a dedicated
provider + SA on the same pool.

| GitHub Actions variable | Purpose |
|---|---|
| `GCP_TERRAFORM_WORKLOAD_IDENTITY_PROVIDER` | WIF provider resource for `terraform.yml` (pool `travelapp-github`, provider `terraform`) |
| `GCP_TERRAFORM_SERVICE_ACCOUNT` | Keyless SA `travelapp-terraform@travel-app-505913.iam.gserviceaccount.com` |

Related (frontend deploy, unchanged): `GCP_WORKLOAD_IDENTITY_PROVIDER`,
`GCP_DEPLOY_SERVICE_ACCOUNT` — see [`CI_CD.md`](./CI_CD.md).

GCP side already provisioned for this repo:

- Pool: `projects/222399970616/locations/global/workloadIdentityPools/travelapp-github`
- Provider `terraform`: OIDC; allows `terraform.yml` on `pull_request` and on
  `push` to `refs/heads/main` for repository id `1227306478`
- SA roles: `roles/viewer`, `roles/serviceusage.serviceUsageAdmin`,
  `roles/secretmanager.admin`, plus `roles/storage.objectAdmin` on the state
  bucket; WIF user binding on `attribute.repository_id/1227306478`

No extra GitHub **secrets** are required for GCP Terraform auth (vars only).
Optional: `TF_VAR_supabase_access_token` as a secret only if CI should manage
Supabase Auth URLs (`enable_supabase=true`).

## Supabase provider (optional)

```sh
export TF_VAR_supabase_access_token='…'  # dashboard PAT; never commit
cd infra
terraform import 'supabase_settings.auth[0]' sbechhqaapdxqutrjtqt
terraform apply -var='enable_supabase=true'
```

Only Auth URL fields (`site_url`, `uri_allow_list`) are set. OAuth client
secrets and database passwords stay out of Terraform.

## Safety

- Secrets use `lifecycle.prevent_destroy`
- API resources use `disable_on_destroy = false`
- Prefer import → plan → apply; never destroy the staging project or App Hosting backend from this stack
- CI continues to deploy the frontend via GitHub Actions + Firebase CLI ([`CI_CD.md`](../CI_CD.md)); Terraform does not replace that pipeline
- Auto-apply on `main` still requires a reviewed PR plan; do not force-push infra changes

## Related

- [`infra/README.md`](../infra/README.md) — short commands
- [`TECH_STACK.md`](./TECH_STACK.md) — stack inventory (GCP, Terraform CI, clients)
- [`LOCAL_DEV.md`](./LOCAL_DEV.md) — secrets for local web/mobile
- [`Architecture.md`](../Architecture.md) — runtime topology
- [`CI_CD.md`](../CI_CD.md) — staging web release pipeline
