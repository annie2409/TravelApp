# WanderSync infrastructure (Terraform)

Manages **GCP + Cloudflare** resources used by staging:

- Required Google APIs (adopt existing enables; never disable on destroy)
- Secret Manager secret shells + IAM for App Hosting and Cloud Run runtime
- Reel-to-pose backend deploy path (Artifact Registry, runtime service account, Cloud Run service)
- Optional Cloudflare edge path (proxied CNAME + rate-limit ruleset)
- Optional Supabase Auth URL settings (`enable_supabase=true`)

Application schema remains in [`../supabase/migrations/`](../supabase/migrations/).
Full operator guide: [`../docs/INFRA.md`](../docs/INFRA.md).

## Quick start

```sh
gcloud config set project travel-app-505913
gcloud auth application-default login
export TF_VAR_cloudflare_api_token='...' # only if managing Cloudflare
cd infra
terraform init
chmod +x ./import.sh
./import.sh
terraform plan
terraform apply
```

## Secret handling

- Terraform manages **secret resources and IAM only**, not secret payloads.
- Cloud Run injects runtime secrets from Secret Manager by name (`latest` version).
- Populate or rotate values with `gcloud secrets versions add ...` or `npm run env:pull -- --seed-from-local`.
- Never commit secret values, tokens, tfstate, or `.tfvars` files with sensitive data.

## Cost/safety defaults

- Cloud Run defaults: `min_instances=0`, `max_instances=1`, `cpu=1`, `memory=512Mi`.
- Cloudflare rate limit defaults to `60 req/min/IP` for `/api/reel-to-pose`.
- Secrets have `prevent_destroy = true`; do not run `terraform destroy` in staging.
