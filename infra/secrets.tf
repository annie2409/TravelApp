# Secret Manager *shells* only — never secret values or versions in git.
# Populate versions with gcloud / npm run env:pull -- --seed-from-local.

locals {
  # Bound by frontend/apphosting.yaml (BUILD and/or RUNTIME).
  app_hosting_secrets = toset([
    "NEXT_PUBLIC_SUPABASE_URL",
    "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
    "YOUTUBE_DATA_API_KEY",
    "GEMINI_API_KEY",
  ])

  # Used by scripts/env-pull.mjs for local web/mobile; not App Hosting runtime.
  local_dev_secrets = toset([
    "EXPO_PUBLIC_WEB_ORIGIN",
    "NEXT_PUBLIC_GOOGLE_MAPS_API_KEY",
  ])

  all_secrets = setunion(local.app_hosting_secrets, local.local_dev_secrets)
}

resource "google_secret_manager_secret" "managed" {
  for_each = local.all_secrets

  project   = var.project_id
  secret_id = each.value

  replication {
    auto {}
  }

  lifecycle {
    prevent_destroy = true
    # Labels / annotations may be set by consoles or App Hosting; do not thrash.
    ignore_changes = [
      labels,
      annotations,
      version_aliases,
    ]
  }

  depends_on = [google_project_service.required]
}
