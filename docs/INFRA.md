# Infrastructure (Terraform)

WanderSync staging runs on **GCP project `travel-app-505913`** and uses
Cloudflare for edge routing/rate-limiting. This guide covers Terraform under
[`infra/`](../infra/).

**Never commit secret values. Never run `terraform destroy` in staging.**

## What Terraform owns

| Area | Managed? | Notes |
|---|---|---|
| Required GCP APIs | Yes | Adopt/keep enabled (`disable_on_destroy = false`) |
| Secret Manager secret shells | Yes | Names only; values/versions out of band |
| App Hosting secret IAM | Yes | Accessor/viewer/version-manager grants |
| Reel-to-pose backend path | Yes | Artifact Registry + runtime SA + Cloud Run + secret injection |
| Cloudflare edge path | Optional | Proxied DNS CNAME + edge rate-limit ruleset |
| Supabase schema / RLS / RPC | No | Owned by SQL migrations |
| Supabase Auth URL settings | Optional | Via provider when `enable_supabase=true` |

## Prerequisites and auth

```sh
gcloud auth login
gcloud config set project travel-app-505913
gcloud auth application-default login
```

Cloudflare (only if Terraform should manage edge resources):

```sh
export TF_VAR_cloudflare_api_token='...' # secret manager / 1Password / vault source
```

Required IAM: manage project services, Secret Manager resources/IAM, Cloud Run,
Artifact Registry, and (if enabled) Cloudflare DNS/rulesets.

## tfstate backend choices

### Local state (default)

`infra/terraform.tfstate` is gitignored and acceptable for one operator.

```sh
cd infra
terraform init
```

### Shared GCS state (recommended for multiple operators)

1. Create and protect a bucket:

```sh
gsutil mb -p travel-app-505913 -l asia-southeast1 gs://travel-app-505913-terraform-state
gsutil versioning set on gs://travel-app-505913-terraform-state
```

2. Uncomment/configure `backend "gcs"` in `infra/versions.tf`.
3. Migrate state:

```sh
terraform init -migrate-state
```

## Variables and secure secret handling

- Fill non-secret inputs in `infra/terraform.tfvars` (copied from example).
- Keep secrets in environment variables (`TF_VAR_*`) or secure runtime systems.
- `cloudflare_api_token` should be env-injected only.
- Runtime secrets are injected into Cloud Run from Secret Manager by name (`latest` version), not stored in Terraform.

Managed runtime secret IDs for reel-to-pose:

- `OPENAI_API_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `SUPABASE_URL`
- `WEBHOOK_SIGNING_SECRET`

Set values safely (value never printed by this guide):

```sh
printf '%s' "$VALUE" | gcloud secrets versions add SECRET_NAME --project=travel-app-505913 --data-file=-
```

Presence checks only:

```sh
gcloud secrets list --project=travel-app-505913
```

## Import/adopt existing resources (required first step)

Before first apply, adopt existing resources:

```sh
cd infra
chmod +x ./import.sh
./import.sh
terraform plan
```

`import.sh` imports APIs, existing Secret Manager resources/IAM, and imports
reel-to-pose Cloud Run/Artifact Registry/runtime SA when those resources already
exist. It skips addresses already in state.

Cloudflare resources are not auto-imported because record/ruleset IDs are
environment-specific; import them manually when adopting existing edge config.

## Plan/apply workflow

```sh
cd infra
terraform fmt -check -recursive
terraform validate
terraform plan
terraform apply
```

Recommended deploy order:

1. Build/push reel-to-pose image tag.
2. Update `cloud_run_image` if needed.
3. Run plan and review for drift/replacements.
4. Apply.
5. Verify API via Cloudflare hostname and Cloud Run health.

## Secret rotation process

1. Add a new secret version in Secret Manager for the same secret ID.
2. Keep Terraform unchanged unless secret IDs change.
3. Roll a new Cloud Run revision (image update or explicit service update) so runtime refreshes env from latest secret versions.
4. Verify endpoint health and error rate.
5. Disable old secret versions per policy after successful verification.

## Cost and behavior guardrails

- Cloud Run defaults keep idle cost low: `min_instances=0`, `max_instances=1`.
- CPU/memory defaults are conservative (`1`, `512Mi`).
- Cloudflare rate-limit default matches current security assumption:
  `60 requests/minute/IP` on `/api/reel-to-pose`.
- Secrets are `prevent_destroy`; accidental deletion is blocked.

## CI validation

GitHub Actions runs Terraform checks on infra changes:

- `terraform fmt -check`
- `terraform validate`

See [`.github/workflows/terraform.yml`](../.github/workflows/terraform.yml).

## Related

- [`infra/README.md`](../infra/README.md)
- [`LOCAL_DEV.md`](./LOCAL_DEV.md)
- [`Architecture.md`](../Architecture.md)
