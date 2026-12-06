provider "google" {
  project = var.project_id
  region  = var.region
}

# The token comes from the SUPABASE_ACCESS_TOKEN environment variable (a GitHub
# Actions secret in CI). It is deliberately not a Terraform variable: saved plan
# files keep variable values in clear text and CI uploads the plan as an
# artifact. With enable_supabase=true and no token the plan fails instead of
# skipping Supabase. The placeholder only lets a GCP-only run
# (enable_supabase=false) configure the provider.
provider "supabase" {
  access_token = var.enable_supabase ? null : "disabled-not-used"
}
