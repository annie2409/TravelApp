terraform {
  required_version = ">= 1.5.0"

  required_providers {
    google = {
      source  = "hashicorp/google"
      version = "~> 6.0"
    }
    supabase = {
      source  = "supabase/supabase"
      version = "~> 1.5"
    }
  }

  # Shared remote state for local operators and GitHub Actions apply.
  # Bucket is created out-of-band (gcloud); do not destroy it from this stack.
  backend "gcs" {
    bucket = "travel-app-505913-terraform-state"
    prefix = "infra"
  }
}
