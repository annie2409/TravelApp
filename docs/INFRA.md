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

Secret names (shells):

- App Hosting: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `YOUTUBE_DATA_API_KEY`, `GEMINI_API_KEY`
- Local / mobile helpers: `EXPO_PUBLIC_WEB_ORIGIN`, `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`

## Prerequisites

```sh
# Terraform >= 1.5, gcloud SDK
gcloud auth login
gcloud config set project travel-app-505913
gcloud auth application-default login
```

IAM needed: enable services, manage Secret Manager, set secret IAM bindings.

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

## Backend state

**Default: local** — `infra/terraform.tfstate` is gitignored. Fine for a single
operator laptop.

**Optional GCS** (shared team state):

1. Create a private bucket (example name only): `travel-app-505913-terraform-state`
2. Uncomment `backend "gcs"` in [`infra/versions.tf`](../infra/versions.tf)
3. `terraform init -migrate-state`

Do not commit state files or `*.tfvars` that contain tokens.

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

## Related

- [`infra/README.md`](../infra/README.md) — short commands
- [`LOCAL_DEV.md`](./LOCAL_DEV.md) — secrets for local web/mobile
- [`Architecture.md`](../Architecture.md) — runtime topology
