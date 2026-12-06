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
| Supabase Auth Site URL + Redirect URLs | Yes | `supabase_settings.auth`; needs `SUPABASE_ACCESS_TOKEN` |
| Terraform remote state bucket | Out of band | `gs://travel-app-505913-terraform-state` (gcloud) |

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

GCP Terraform auth needs no GitHub **secrets** (vars only). Supabase needs one:

| GitHub Actions secret | Purpose |
|---|---|
| `SUPABASE_ACCESS_TOKEN` | Supabase access token for the Management API. Plan and apply fail without it. |

## Supabase Auth URLs

Terraform owns two Auth settings of project `sbechhqaapdxqutrjtqt`
([`infra/supabase.tf`](../infra/supabase.tf)):

| Setting | Dashboard name | Source |
|---|---|---|
| `site_url` | Authentication → URL Configuration → Site URL | `var.supabase_site_url` |
| `uri_allow_list` | Authentication → URL Configuration → Redirect URLs | `var.supabase_additional_redirect_urls` |

The provider sends only these two keys (PATCH). Sign-in providers, OAuth
client secrets, SMTP, rate limits and every other auth setting stay in the
dashboard and are not read into state after the first apply.

**Change redirect URLs in `infra/variables.tf`, not in the dashboard.** The
list in code replaces the live list, so a URL added only in the dashboard is
deleted by the next apply.

### Token

Create the token at <https://supabase.com/dashboard/account/tokens> from an
account that can edit Auth settings of the project (organisation Owner or
Administrator). Store it as the repository Actions secret:

```sh
gh secret set SUPABASE_ACCESS_TOKEN --repo annie2409/TravelApp   # paste at the prompt
```

Terraform reads it from the `SUPABASE_ACCESS_TOKEN` environment variable. It
is not a Terraform variable, because saved plan files keep variable values in
clear text and CI uploads the plan as an artifact. Rotate it by setting the
secret again.

### Plan guard

After `terraform plan`, CI runs
[`infra/scripts/supabase-auth-plan-guard.sh`](../infra/scripts/supabase-auth-plan-guard.sh).
It prints the live and planned values of the managed keys in the job summary
and fails the job (before apply on `main`) when the plan would:

- remove a redirect URL that is live,
- change the Site URL, or
- write the settings without having read the live values.

Adding a redirect URL passes. For an intended removal or Site URL change, set
the Actions variable `SUPABASE_AUTH_ALLOW_DESTRUCTIVE` to `true`, merge, then
delete the variable.

### First import

`infra/supabase.tf` has an `import` block, so the first plan adopts the live
settings. That plan reads `1 to import, 0 to add, 1 to change`. The import
reads every settings group (auth, API, database, network, storage, SSL), and
the diff lists all unmanaged keys as removed. They leave Terraform state only;
the apply sends `site_url` and `uri_allow_list`. Managed keys that match the
live project appear as unchanged context lines, and the guard reports
`unchanged`. Later plans read `No changes`.

The first plan prints the non-secret auth, API, database, network and storage
settings of the project in the job log. Secrets are not included: the API
returns them hashed and the provider drops them on import.

### Local runs

```sh
export SUPABASE_ACCESS_TOKEN='…'   # never commit
cd infra && terraform plan
```

`-var enable_supabase=false` skips Supabase without a token. Use it only on a
stack that has never imported the settings; once they are in state the
resource has `prevent_destroy` and the plan fails.

## Safety

- Secrets use `lifecycle.prevent_destroy`
- API resources use `disable_on_destroy = false`
- Prefer import → plan → apply; never destroy the staging project or App Hosting backend from this stack
- CI continues to deploy the frontend via GitHub Actions + Firebase CLI ([`CI_CD.md`](../CI_CD.md)); Terraform does not replace that pipeline
- Auto-apply on `main` still requires a reviewed PR plan; do not force-push infra changes
- The Supabase plan guard stops an apply that would remove a live redirect URL or change the Site URL

## Related

- [`infra/README.md`](../infra/README.md) — short commands
- [`TECH_STACK.md`](./TECH_STACK.md) — stack inventory (GCP, Terraform CI, clients)
- [`LOCAL_DEV.md`](./LOCAL_DEV.md) — secrets for local web/mobile
- [`Architecture.md`](../Architecture.md) — runtime topology
- [`CI_CD.md`](../CI_CD.md) — staging web release pipeline
