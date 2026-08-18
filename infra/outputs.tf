output "backend_url" {
  description = "The default URL of the deployed Cloud Run service"
  value       = google_cloud_run_v2_service.backend.uri
}

output "backend_custom_domain" {
  description = "The custom domain mapping, if configured"
  value       = var.backend_custom_domain != "" ? google_cloud_run_domain_mapping.domain[0].status[0].resource_records : null
}

output "cloud_sql_instance_name" {
  description = "The name of the Cloud SQL instance"
  value       = google_sql_database_instance.instance.name
}

output "cloud_sql_connection_name" {
  description = "The connection name of the Cloud SQL instance"
  value       = google_sql_database_instance.instance.connection_name
}

output "artifact_registry_repo" {
  description = "The URL of the Artifact Registry repository for Docker images"
  value       = "${var.region}-docker.pkg.dev/${var.project_id}/${google_artifact_registry_repository.repo.repository_id}"
}

output "service_account_email" {
  description = "The email of the Service Account used by Cloud Run"
  value       = google_service_account.cloudrun_sa.email
}

output "vercel_env_config" {
  description = "Environment variables to set in the Vercel frontend project"
  value       = <<EOF
NEXT_PUBLIC_API_URL=$${var.backend_custom_domain != "" ? "https://$${var.backend_custom_domain}" : google_cloud_run_v2_service.backend.uri}
EOF
}
