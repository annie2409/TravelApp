output "project_id" {
  value       = var.project_id
  description = "GCP project managed by this stack."
}

output "secret_ids" {
  value       = sort(keys(google_secret_manager_secret.managed))
  description = "Secret Manager secret IDs (shells only; no values)."
}

output "app_hosting_secret_ids" {
  value       = sort(tolist(local.app_hosting_secrets))
  description = "Secrets granted to the App Hosting compute service account."
}

output "supabase_project_ref" {
  value       = var.supabase_project_ref
  description = "Supabase project ref (settings optional via enable_supabase)."
}

output "enabled_apis" {
  value       = sort(tolist(local.required_apis))
  description = "APIs ensured by google_project_service.required."
}
