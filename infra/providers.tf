provider "google" {
  project = var.project_id
  region  = var.region
}

provider "cloudflare" {
  api_token = var.cloudflare_api_token != "" ? var.cloudflare_api_token : "disabled-not-used"
}

# Configured only so optional supabase_settings can be enabled later.
# GCP-only plan/apply works without a real token: use a non-empty placeholder
# when enable_supabase=false. Never commit a real PAT.
provider "supabase" {
  access_token = var.supabase_access_token != "" ? var.supabase_access_token : "disabled-not-used"
}
