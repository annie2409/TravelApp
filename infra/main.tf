terraform {
  required_providers {
    google = {
      source  = "hashicorp/google"
      version = "~> 5.0"
    }
    google-beta = {
      source  = "hashicorp/google-beta"
      version = "~> 5.0"
    }
    random = {
      source  = "hashicorp/random"
      version = "~> 3.0"
    }
  }
}

provider "google" {
  project = var.project_id
  region  = var.region
}

provider "google-beta" {
  project = var.project_id
  region  = var.region
}

# ------------------------------------------------------------------------------
# Enable Required APIs
# ------------------------------------------------------------------------------
resource "google_project_service" "apis" {
  for_each = toset([
    "run.googleapis.com",
    "sqladmin.googleapis.com",
    "artifactregistry.googleapis.com",
    "secretmanager.googleapis.com",
    "vpcaccess.googleapis.com",
    "compute.googleapis.com",
    "cloudbuild.googleapis.com",
    "servicenetworking.googleapis.com"
  ])

  service            = each.key
  disable_on_destroy = false
}

# ------------------------------------------------------------------------------
# VPC and Networking
# ------------------------------------------------------------------------------
resource "google_compute_network" "vpc" {
  name                    = "wandersync-vpc-${var.environment}"
  auto_create_subnetworks = true
  depends_on              = [google_project_service.apis]
}

# Global IP allocation for Cloud SQL Private Service Connect
resource "google_compute_global_address" "private_ip_address" {
  name          = "wandersync-private-ip-${var.environment}"
  purpose       = "VPC_PEERING"
  address_type  = "INTERNAL"
  prefix_length = 16
  network       = google_compute_network.vpc.id
}

resource "google_service_networking_connection" "private_vpc_connection" {
  network                 = google_compute_network.vpc.id
  service                 = "servicenetworking.googleapis.com"
  reserved_peering_ranges = [google_compute_global_address.private_ip_address.name]
}

# Serverless VPC Connector for Cloud Run to access Cloud SQL
resource "google_vpc_access_connector" "connector" {
  name          = "wandersync-vpc-cx-${var.environment}"
  region        = var.region
  network       = google_compute_network.vpc.name
  ip_cidr_range = "10.8.0.0/28"
  machine_type  = "e2-micro"
  min_instances = 2
  max_instances = 3
  depends_on    = [google_project_service.apis]
}

# ------------------------------------------------------------------------------
# Artifact Registry
# ------------------------------------------------------------------------------
resource "google_artifact_registry_repository" "repo" {
  location      = var.region
  repository_id = "wandersync"
  description   = "Docker repository for WanderSync backend"
  format        = "DOCKER"
  depends_on    = [google_project_service.apis]
}

# ------------------------------------------------------------------------------
# Cloud SQL (PostgreSQL)
# ------------------------------------------------------------------------------
resource "google_sql_database_instance" "instance" {
  name             = "wandersync-db-${var.environment}-${random_id.db_name_suffix.hex}"
  database_version = "POSTGRES_16"
  region           = var.region
  # Set deletion_protection to false for dev/testing. Change to true for real production.
  deletion_protection = false

  settings {
    tier = var.db_tier
    ip_configuration {
      ipv4_enabled    = false
      private_network = google_compute_network.vpc.id
    }
    backup_configuration {
      enabled                        = true
      start_time                     = "02:00"
      point_in_time_recovery_enabled = true
    }
  }

  depends_on = [google_service_networking_connection.private_vpc_connection]
}

resource "random_id" "db_name_suffix" {
  byte_length = 4
}

resource "google_sql_database" "database" {
  name     = "wandersync"
  instance = google_sql_database_instance.instance.name
}

resource "random_password" "db_password" {
  length  = 24
  special = true
  # Only URL-safe special chars to avoid breaking the DATABASE_URL connection string
  override_special = "_-~."
}

resource "google_sql_user" "user" {
  name     = "wandersync_user"
  instance = google_sql_database_instance.instance.name
  password = random_password.db_password.result
}

# ------------------------------------------------------------------------------
# Secret Manager
# ------------------------------------------------------------------------------
resource "google_secret_manager_secret" "db_url" {
  secret_id = "database-url"
  replication {
    auto {}
  }
  depends_on = [google_project_service.apis]
}

resource "google_secret_manager_secret_version" "db_url_data" {
  secret      = google_secret_manager_secret.db_url.id
  secret_data = "postgresql://${google_sql_user.user.name}:${google_sql_user.user.password}@/wandersync?host=/cloudsql/${google_sql_database_instance.instance.connection_name}"
}

resource "google_secret_manager_secret" "jwt_secret" {
  secret_id = "jwt-secret"
  replication {
    auto {}
  }
  depends_on = [google_project_service.apis]
}

resource "google_secret_manager_secret_version" "jwt_secret_data" {
  secret      = google_secret_manager_secret.jwt_secret.id
  secret_data = "CHANGE_ME_JWT_SECRET" # Placeholder, update manually via UI or CLI
}

resource "google_secret_manager_secret" "google_client_id" {
  secret_id = "google-client-id"
  replication {
    auto {}
  }
  depends_on = [google_project_service.apis]
}

resource "google_secret_manager_secret_version" "google_client_id_data" {
  secret      = google_secret_manager_secret.google_client_id.id
  secret_data = "CHANGE_ME_GOOGLE_CLIENT_ID" # Placeholder
}

resource "google_secret_manager_secret" "google_maps_api_key" {
  secret_id = "google-maps-api-key"
  replication {
    auto {}
  }
  depends_on = [google_project_service.apis]
}

resource "google_secret_manager_secret_version" "google_maps_api_key_data" {
  secret      = google_secret_manager_secret.google_maps_api_key.id
  secret_data = "CHANGE_ME_GOOGLE_MAPS_API_KEY" # Placeholder
}

# ------------------------------------------------------------------------------
# IAM & Service Accounts
# ------------------------------------------------------------------------------
resource "google_service_account" "cloudrun_sa" {
  account_id   = "wandersync-cr-sa-${var.environment}"
  display_name = "Cloud Run Service Account for WanderSync ${var.environment}"
}

resource "google_project_iam_member" "cloudsql_client" {
  project = var.project_id
  role    = "roles/cloudsql.client"
  member  = "serviceAccount:${google_service_account.cloudrun_sa.email}"
}

resource "google_project_iam_member" "secret_accessor" {
  project = var.project_id
  role    = "roles/secretmanager.secretAccessor"
  member  = "serviceAccount:${google_service_account.cloudrun_sa.email}"
}

# ------------------------------------------------------------------------------
# Cloud Run (v2)
# ------------------------------------------------------------------------------
resource "google_cloud_run_v2_service" "backend" {
  name     = "wandersync-backend-${var.environment}"
  location = var.region
  ingress  = "INGRESS_TRAFFIC_ALL"

  template {
    service_account = google_service_account.cloudrun_sa.email
    
    # Session affinity is required for WebSocket (Socket.io) long-polling fallback
    session_affinity = true
    
    # Cap at 1 instance for simple Socket.io without Redis adapter
    scaling {
      min_instance_count = 0
      max_instance_count = 1
    }

    volumes {
      name = "cloudsql"
      cloud_sql_instance {
        instances = [google_sql_database_instance.instance.connection_name]
      }
    }

    vpc_access {
      connector = google_vpc_access_connector.connector.id
      egress    = "PRIVATE_RANGES_ONLY"
    }

    containers {
      # Use a placeholder image initially. CI/CD will deploy the real image later.
      image = "us-docker.pkg.dev/cloudrun/container/hello"
      
      resources {
        limits = {
          cpu    = "1000m"
          memory = "512Mi"
        }
      }

      ports {
        container_port = 8080
      }

      env {
        name  = "PORT"
        value = "8080"
      }
      env {
        name  = "NODE_ENV"
        value = "production"
      }
      env {
        name  = "FRONTEND_URL"
        value = var.frontend_url
      }
      env {
        name  = "FRONTEND_URLS"
        value = var.frontend_url
      }

      # Secrets
      env {
        name = "DATABASE_URL"
        value_source {
          secret_key_ref {
            secret  = google_secret_manager_secret.db_url.secret_id
            version = "latest"
          }
        }
      }
      env {
        name = "JWT_SECRET"
        value_source {
          secret_key_ref {
            secret  = google_secret_manager_secret.jwt_secret.secret_id
            version = "latest"
          }
        }
      }
      env {
        name = "GOOGLE_CLIENT_ID"
        value_source {
          secret_key_ref {
            secret  = google_secret_manager_secret.google_client_id.secret_id
            version = "latest"
          }
        }
      }

      volume_mounts {
        name       = "cloudsql"
        mount_path = "/cloudsql"
      }
    }
  }

  depends_on = [
    google_project_iam_member.secret_accessor,
    google_secret_manager_secret_version.db_url_data,
    google_secret_manager_secret_version.jwt_secret_data,
    google_secret_manager_secret_version.google_client_id_data
  ]
}

# Allow unauthenticated access to the Cloud Run service (public API)
resource "google_cloud_run_service_iam_member" "public_access" {
  location = google_cloud_run_v2_service.backend.location
  service  = google_cloud_run_v2_service.backend.name
  role     = "roles/run.invoker"
  member   = "allUsers"
}

# ------------------------------------------------------------------------------
# Cloud Run Domain Mapping (Optional)
# ------------------------------------------------------------------------------
resource "google_cloud_run_domain_mapping" "domain" {
  count    = var.backend_custom_domain != "" ? 1 : 0
  location = var.region
  name     = var.backend_custom_domain

  metadata {
    namespace = var.project_id
  }

  spec {
    route_name = google_cloud_run_v2_service.backend.name
  }

  # Use v1 for domain mapping as v2 doesn't have a direct equivalent yet
  provider = google-beta
}
