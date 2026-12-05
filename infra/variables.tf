variable "project_id" {
  type        = string
  description = "GCP project that hosts Firebase App Hosting + Secret Manager."
  default     = "travel-app-505913"
}

variable "region" {
  type        = string
  description = "Primary GCP region (App Hosting staging is asia-southeast1)."
  default     = "asia-southeast1"
}

variable "app_hosting_compute_sa" {
  type        = string
  description = "Firebase App Hosting compute service account email."
  default     = "firebase-app-hosting-compute@travel-app-505913.iam.gserviceaccount.com"
}

variable "app_hosting_service_agent" {
  type        = string
  description = "Firebase App Hosting service agent (secret version manager)."
  default     = "service-222399970616@gcp-sa-firebaseapphosting.iam.gserviceaccount.com"
}

variable "supabase_project_ref" {
  type        = string
  description = "Hosted Supabase project ref (schema still owned by supabase/migrations/)."
  default     = "sbechhqaapdxqutrjtqt"
}

variable "enable_supabase" {
  type        = bool
  description = "When true, manage selected Supabase project settings via the Supabase provider."
  default     = false
}

variable "supabase_access_token" {
  type        = string
  description = "Supabase management API token. Prefer env TF_VAR_supabase_access_token; never commit."
  default     = ""
  sensitive   = true
}

variable "supabase_site_url" {
  type        = string
  description = "Auth Site URL when enable_supabase is true."
  default     = "https://wandersync-staging--travel-app-505913.asia-southeast1.hosted.app"
}

variable "supabase_additional_redirect_urls" {
  type        = list(string)
  description = "Extra Auth redirect URLs when enable_supabase is true."
  default = [
    "https://wandersync-staging--travel-app-505913.asia-southeast1.hosted.app/login/verify",
    "http://localhost:3000/login/verify",
    "wandersync://login/callback",
  ]
}

variable "cloud_run_service_name" {
  type        = string
  description = "Cloud Run service for the reel-to-pose backend."
  default     = "reel-to-pose-api"
}

variable "cloud_run_image" {
  type        = string
  description = "Container image URI deployed to Cloud Run."
  default     = "asia-southeast1-docker.pkg.dev/travel-app-505913/reel-to-pose/reel-to-pose:latest"
}

variable "cloud_run_port" {
  type        = number
  description = "Container port for the backend."
  default     = 8080
}

variable "cloud_run_min_instances" {
  type        = number
  description = "Minimum Cloud Run instances (keep at 0 to reduce idle cost)."
  default     = 0
}

variable "cloud_run_max_instances" {
  type        = number
  description = "Maximum Cloud Run instances to cap spend."
  default     = 1
}

variable "cloud_run_cpu" {
  type        = string
  description = "Cloud Run container CPU limit."
  default     = "1"
}

variable "cloud_run_memory" {
  type        = string
  description = "Cloud Run container memory limit."
  default     = "512Mi"
}

variable "cloud_run_request_timeout_seconds" {
  type        = number
  description = "Request timeout in seconds."
  default     = 60
}

variable "cloud_run_concurrency" {
  type        = number
  description = "Max requests per Cloud Run instance."
  default     = 40
}

variable "cloud_run_ingress" {
  type        = string
  description = "Cloud Run ingress mode."
  default     = "INGRESS_TRAFFIC_ALL"
}

variable "cloud_run_runtime_sa_id" {
  type        = string
  description = "Service account id for reel-to-pose Cloud Run runtime."
  default     = "reel-pose-runtime"
}

variable "artifact_registry_repository_id" {
  type        = string
  description = "Artifact Registry repository for reel-to-pose images."
  default     = "reel-to-pose"
}

variable "cloudflare_zone_id" {
  type        = string
  description = "Cloudflare zone id for edge DNS/rate-limiting."
  default     = ""
}

variable "cloudflare_api_token" {
  type        = string
  description = "Cloudflare API token (set by TF_VAR_cloudflare_api_token)."
  default     = ""
  sensitive   = true
}

variable "cloudflare_api_hostname" {
  type        = string
  description = "Public API hostname routed through Cloudflare."
  default     = ""
}

variable "cloudflare_enable_rate_limit" {
  type        = bool
  description = "Whether to manage Cloudflare edge rate-limit rule for API paths."
  default     = true
}

variable "cloudflare_rate_limit_path_prefix" {
  type        = string
  description = "Path prefix to protect with Cloudflare rate limiting."
  default     = "/api/reel-to-pose"
}

variable "cloudflare_rate_limit_requests_per_minute" {
  type        = number
  description = "Requests per minute per client IP."
  default     = 60
}

variable "cloudflare_rate_limit_mitigation_seconds" {
  type        = number
  description = "How long to block once over limit."
  default     = 60
}
