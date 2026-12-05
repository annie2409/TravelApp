# WanderSync infrastructure (Terraform)

Manages **GCP project `travel-app-505913`** pieces that already back staging:

- Required Google APIs (adopt existing enables; never disable on destroy)
- Secret Manager **secret resources** (names only — no values in git)
- IAM so Firebase App Hosting can read App Hosting–bound secrets

Optional: Supabase **Auth URL settings** via the Supabase provider (`enable_supabase=true`). Application schema stays in [`../supabase/migrations/`](../supabase/migrations/).

Full operator guide: [`../docs/INFRA.md`](../docs/INFRA.md).

## Prerequisites

- [Terraform](https://developer.hashicorp.com/terraform/install) ≥ 1.5
- `gcloud` authenticated to `travel-app-505913` with rights to manage services, secrets, and IAM
- Application Default Credentials: `gcloud auth application-default login`

```sh
gcloud config set project travel-app-505913
gcloud auth application-default login
cd infra
terraform init
```

## Import first (do this before apply)

Live secrets and IAM already exist. Import them so Terraform adopts instead of recreating:

```sh
chmod +x ./import.sh
./import.sh
terraform plan
```

Expect an empty plan, or only creation of the `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` **shell** if that secret is still missing. Review carefully. **Never `terraform destroy` staging.**

## Apply

```sh
terraform apply
```

Add or rotate secret *values* outside Terraform:

```sh
# from repo root
npm run env:pull -- --seed-from-local
# or:
printf '%s' "$VALUE" | gcloud secrets versions add SECRET_NAME --data-file=-
```

## State

Remote state uses GCS (`travel-app-505913-terraform-state` / prefix `infra`),
configured in `versions.tf`. Local `terraform.tfstate` is gitignored leftover
only. GitHub Actions plans/applies against the same backend. See
[`../docs/INFRA.md`](../docs/INFRA.md).

## CI

PRs touching `infra/**` run `fmt -check`, `init`, `validate`, and `plan`.
Merges to `main` auto-apply. Auth is WIF (same pattern as App Hosting deploy).
Details and required GitHub variables: [`../docs/INFRA.md`](../docs/INFRA.md).

## Supabase (optional)

```sh
export TF_VAR_supabase_access_token='…'   # dashboard PAT; never commit
terraform apply -var='enable_supabase=true'
```

Google OAuth client secrets remain in the Supabase dashboard only.
