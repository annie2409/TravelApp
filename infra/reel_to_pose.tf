locals {
  reel_to_pose_plain_env = {
    ENVIRONMENT               = "staging"
    LOG_LEVEL                 = "info"
    DEFAULT_RATE_LIMIT_WINDOW = "60"
  }

  reel_to_pose_secret_env = {
    OPENAI_API_KEY            = "OPENAI_API_KEY"
    SUPABASE_SERVICE_ROLE_KEY = "SUPABASE_SERVICE_ROLE_KEY"
    SUPABASE_URL              = "SUPABASE_URL"
    WEBHOOK_SIGNING_SECRET    = "WEBHOOK_SIGNING_SECRET"
  }

  cloudflare_config_enabled = trimspace(var.cloudflare_zone_id) != "" && trimspace(var.cloudflare_api_hostname) != "" && trimspace(var.cloudflare_api_token) != ""
}

resource "google_artifact_registry_repository" "reel_to_pose" {
  project       = var.project_id
  location      = var.region
  repository_id = var.artifact_registry_repository_id
  format        = "DOCKER"
  description   = "Container images for reel-to-pose backend."

  depends_on = [google_project_service.required]
}

resource "google_service_account" "reel_to_pose_runtime" {
  project      = var.project_id
  account_id   = var.cloud_run_runtime_sa_id
  display_name = "Runtime SA for reel-to-pose Cloud Run"
}

resource "google_secret_manager_secret" "reel_to_pose_runtime" {
  for_each = local.reel_to_pose_secret_env

  project   = var.project_id
  secret_id = each.value

  replication {
    auto {}
  }

  lifecycle {
    prevent_destroy = true
    ignore_changes = [
      labels,
      annotations,
      version_aliases,
    ]
  }

  depends_on = [google_project_service.required]
}

resource "google_secret_manager_secret_iam_member" "reel_to_pose_runtime_accessor" {
  for_each = google_secret_manager_secret.reel_to_pose_runtime

  project   = var.project_id
  secret_id = each.value.secret_id
  role      = "roles/secretmanager.secretAccessor"
  member    = "serviceAccount:${google_service_account.reel_to_pose_runtime.email}"
}

resource "google_cloud_run_v2_service" "reel_to_pose" {
  project             = var.project_id
  location            = var.region
  name                = var.cloud_run_service_name
  ingress             = var.cloud_run_ingress
  deletion_protection = true

  template {
    service_account                  = google_service_account.reel_to_pose_runtime.email
    timeout                          = "${var.cloud_run_request_timeout_seconds}s"
    max_instance_request_concurrency = var.cloud_run_concurrency

    scaling {
      min_instance_count = var.cloud_run_min_instances
      max_instance_count = var.cloud_run_max_instances
    }

    containers {
      image = var.cloud_run_image

      resources {
        limits = {
          cpu    = var.cloud_run_cpu
          memory = var.cloud_run_memory
        }
      }

      ports {
        container_port = var.cloud_run_port
      }

      dynamic "env" {
        for_each = local.reel_to_pose_plain_env
        content {
          name  = env.key
          value = env.value
        }
      }

      dynamic "env" {
        for_each = local.reel_to_pose_secret_env
        content {
          name = env.key
          value_source {
            secret_key_ref {
              secret  = env.value
              version = "latest"
            }
          }
        }
      }
    }
  }

  traffic {
    percent = 100
    type    = "TRAFFIC_TARGET_ALLOCATION_TYPE_LATEST"
  }

  depends_on = [
    google_project_service.required,
    google_secret_manager_secret_iam_member.reel_to_pose_runtime_accessor,
  ]
}

resource "cloudflare_record" "reel_to_pose_api" {
  count = local.cloudflare_config_enabled ? 1 : 0

  zone_id = var.cloudflare_zone_id
  name    = var.cloudflare_api_hostname
  type    = "CNAME"
  proxied = true
  ttl     = 1
  value   = replace(google_cloud_run_v2_service.reel_to_pose.uri, "https://", "")
}

resource "cloudflare_ruleset" "reel_to_pose_rate_limit" {
  count = local.cloudflare_config_enabled && var.cloudflare_enable_rate_limit ? 1 : 0

  zone_id = var.cloudflare_zone_id
  name    = "reel-to-pose-api-rate-limit"
  kind    = "zone"
  phase   = "http_ratelimit"

  rules {
    description = "Rate-limit reel-to-pose API requests by source IP."
    expression  = "(http.host eq \"${var.cloudflare_api_hostname}\" and starts_with(http.request.uri.path, \"${var.cloudflare_rate_limit_path_prefix}\"))"
    enabled     = true
    action      = "block"

    ratelimit {
      characteristics     = ["ip.src"]
      period              = 60
      requests_per_period = var.cloudflare_rate_limit_requests_per_minute
      mitigation_timeout  = var.cloudflare_rate_limit_mitigation_seconds
    }
  }
}
