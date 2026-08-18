variable "project_id" {
  type        = string
  description = "The Google Cloud Project ID"
}

variable "region" {
  type        = string
  description = "The Google Cloud region to deploy resources in"
  default     = "australia-southeast1"
}

variable "environment" {
  type        = string
  description = "The deployment environment (e.g., production, staging)"
  default     = "production"
}

variable "db_tier" {
  type        = string
  description = "The machine tier for the Cloud SQL PostgreSQL instance"
  default     = "db-f1-micro"
}

variable "backend_custom_domain" {
  type        = string
  description = "Custom domain for the Cloud Run backend (e.g., api.example.com). Leave empty if not mapping a custom domain."
  default     = ""
}

variable "frontend_url" {
  type        = string
  description = "The URL of the Vercel frontend, used for CORS configuration (e.g., https://wandersync.vercel.app)"
}
