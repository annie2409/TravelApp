# Adopt existing App Hosting → Secret Manager grants. Import before first apply
# so Terraform does not attempt to recreate live bindings.

resource "google_secret_manager_secret_iam_member" "app_hosting_accessor" {
  for_each = local.app_hosting_secrets

  project   = var.project_id
  secret_id = google_secret_manager_secret.managed[each.value].secret_id
  role      = "roles/secretmanager.secretAccessor"
  member    = "serviceAccount:${var.app_hosting_compute_sa}"
}

resource "google_secret_manager_secret_iam_member" "app_hosting_viewer" {
  for_each = local.app_hosting_secrets

  project   = var.project_id
  secret_id = google_secret_manager_secret.managed[each.value].secret_id
  role      = "roles/secretmanager.viewer"
  member    = "serviceAccount:${var.app_hosting_compute_sa}"
}

resource "google_secret_manager_secret_iam_member" "app_hosting_version_manager" {
  for_each = local.app_hosting_secrets

  project   = var.project_id
  secret_id = google_secret_manager_secret.managed[each.value].secret_id
  role      = "roles/secretmanager.secretVersionManager"
  member    = "serviceAccount:${var.app_hosting_service_agent}"
}
