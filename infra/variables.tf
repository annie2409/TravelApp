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
  description = "Extra Auth redirect URLs when enable_supabase is true. Must list every live Redirect URL — applying a shorter list deletes the rest."
  default = [
    "https://wandersync-staging--travel-app-505913.asia-southeast1.hosted.app/login/verify",
    "http://localhost:3000/login/verify",
    "wandersync://login/callback",
    "exp://**/--/login/callback",
  ]
}
