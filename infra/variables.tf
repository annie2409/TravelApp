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
  description = "Manage Supabase Auth URL settings. Needs SUPABASE_ACCESS_TOKEN in the environment. Set false only for a GCP-only run on a stack that has never imported the Supabase settings."
  default     = true
}

variable "supabase_site_url" {
  type        = string
  description = "Supabase Auth Site URL. Must equal the live value unless the change is intended."
  default     = "https://wandersync-staging--travel-app-505913.asia-southeast1.hosted.app"
}

variable "supabase_additional_redirect_urls" {
  type        = list(string)
  description = "Supabase Auth Redirect URLs, in the order the API stores them. This is the whole list: a live URL missing here is deleted on apply."
  default = [
    "https://wandersync.hobi.com.au/login/verify",
    "https://wandersync-staging--travel-app-505913.asia-southeast1.hosted.app/login/verify",
    "wandersync://login/callback",
    "exp://**/--/login/callback",
  ]

  validation {
    condition = alltrue([
      for url in var.supabase_additional_redirect_urls : trimspace(url) != "" && !strcontains(url, ",")
    ])
    error_message = "Redirect URLs must be non-empty and must not contain a comma (the API stores them comma-separated)."
  }
}
