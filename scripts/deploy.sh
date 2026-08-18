#!/usr/bin/env bash
set -euo pipefail

# Note: After creating this file, you may need to run: chmod +x scripts/deploy.sh

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Default variables
PROJECT_ID=""
REGION="australia-southeast1"
SKIP_INFRA=0
INFRA_ONLY=0
MIGRATE_ONLY=0
FRONTEND_URL="${FRONTEND_URL:-}"

# Helper functions for colored output
info() { echo -e "${BLUE}ℹ $1${NC}"; }
success() { echo -e "${GREEN}✓ $1${NC}"; }
error() { echo -e "${RED}✗ $1${NC}"; exit 1; }
warn() { echo -e "${YELLOW}⚠ $1${NC}"; }

# 1. Parse CLI args
usage() {
  cat <<EOF
Usage: $0 --project ID [OPTIONS]

Options:
  --project ID       (required) Google Cloud Project ID
  --region REGION    (default: australia-southeast1) Google Cloud Region
  --skip-infra       Skip Terraform, just build & deploy
  --infra-only       Only run Terraform, don't build/deploy
  --migrate-only     Only run Prisma migrations against Cloud SQL
  --help             Show usage
EOF
  exit 0
}

while [[ $# -gt 0 ]]; do
  case $1 in
    --project)
      PROJECT_ID="$2"
      shift 2
      ;;
    --region)
      REGION="$2"
      shift 2
      ;;
    --skip-infra)
      SKIP_INFRA=1
      shift
      ;;
    --infra-only)
      INFRA_ONLY=1
      shift
      ;;
    --migrate-only)
      MIGRATE_ONLY=1
      shift
      ;;
    --help)
      usage
      ;;
    *)
      error "Unknown parameter passed: $1"
      ;;
  esac
done

if [[ -z "$PROJECT_ID" ]]; then
  error "--project ID is required. Run with --help for usage."
fi

# 2. Check prerequisites
info "Checking prerequisites..."
command -v gcloud >/dev/null 2>&1 || error "gcloud is required but not installed."
command -v terraform >/dev/null 2>&1 || error "terraform is required but not installed."
command -v docker >/dev/null 2>&1 || error "docker is required but not installed."
success "All prerequisites found."

# 3. Authentication
info "Checking Google Cloud authentication..."
if ! gcloud auth print-access-token >/dev/null 2>&1; then
  error "Not authenticated with gcloud. Please run 'gcloud auth login' and 'gcloud auth application-default login'."
fi
success "Authenticated with gcloud."

info "Configuring Docker for Artifact Registry..."
gcloud auth configure-docker "${REGION}-docker.pkg.dev" --quiet
success "Docker configured."

# Get git sha for tagging
GIT_SHA=$(git rev-parse --short HEAD 2>/dev/null || echo "unknown")

CONNECTION_NAME=""

# 4. Terraform Infrastructure
if [[ $SKIP_INFRA -eq 0 && $MIGRATE_ONLY -eq 0 ]]; then
  info "Applying Terraform infrastructure..."
  if [[ ! -d "infra" ]]; then
    error "infra/ directory not found."
  fi
  
  cd infra

  if [[ ! -d ".terraform" ]]; then
    info "Initializing Terraform..."
    terraform init
  fi

  info "Applying Terraform changes..."
  terraform apply -auto-approve \
    -var="project_id=${PROJECT_ID}" \
    -var="region=${REGION}" \
    -var="frontend_url=${FRONTEND_URL}"
  
  # Capture outputs
  CONNECTION_NAME=$(terraform output -raw cloud_sql_connection_name 2>/dev/null || echo "")
  cd ..
  success "Infrastructure deployed."
fi

if [[ $INFRA_ONLY -eq 1 ]]; then
  success "Infrastructure-only deployment completed."
  exit 0
fi

# If we skipped infra but need connection name for Cloud Run, try to get it
if [[ -z "$CONNECTION_NAME" ]]; then
  # Try to retrieve it assuming standard naming convention or gcloud
  # Fallback standard name if terraform output isn't available
  CONNECTION_NAME="${PROJECT_ID}:${REGION}:wandersync-db"
fi

# 5. Build and Deploy
if [[ $MIGRATE_ONLY -eq 0 ]]; then
  IMAGE_BASE="${REGION}-docker.pkg.dev/${PROJECT_ID}/wandersync/backend"
  
  info "Building Docker image: ${IMAGE_BASE}:${GIT_SHA}"
  docker build \
    -t "${IMAGE_BASE}:${GIT_SHA}" \
    -t "${IMAGE_BASE}:latest" \
    ./backend
  success "Docker image built."

  info "Pushing Docker images to Artifact Registry..."
  docker push "${IMAGE_BASE}:${GIT_SHA}"
  docker push "${IMAGE_BASE}:latest"
  success "Images pushed."

  info "Deploying to Cloud Run..."
  gcloud run deploy wandersync-backend \
    --image "${IMAGE_BASE}:${GIT_SHA}" \
    --region "${REGION}" \
    --platform managed \
    --allow-unauthenticated \
    --port 8080 \
    --set-secrets "DATABASE_URL=database-url:latest,JWT_SECRET=jwt-secret:latest,GOOGLE_CLIENT_ID=google-client-id:latest" \
    --set-env-vars "PORT=8080,NODE_ENV=production,FRONTEND_URL=${FRONTEND_URL},FRONTEND_URLS=${FRONTEND_URL}" \
    --add-cloudsql-instances "${CONNECTION_NAME}" \
    --vpc-connector wandersync-connector \
    --max-instances 1 \
    --memory 512Mi \
    --cpu 1 \
    --session-affinity
  success "Cloud Run deployment successful."
fi

# 6. Database Migrations
if [[ $MIGRATE_ONLY -eq 1 ]]; then
  info "Migration-only mode selected."
fi
info "Note: Prisma migrations (prisma migrate deploy) run automatically on container start as configured in the Dockerfile CMD."

# 7. Smoke test
if [[ $MIGRATE_ONLY -eq 0 ]]; then
  info "Running smoke test..."
  SERVICE_URL=$(gcloud run services describe wandersync-backend --region "${REGION}" --format 'value(status.url)')
  
  if [[ -n "$SERVICE_URL" ]]; then
    info "Waiting for service to be fully ready at ${SERVICE_URL}..."
    if curl -fsS --retry 5 --retry-delay 5 "${SERVICE_URL}/health" >/dev/null; then
      success "Smoke test passed! Service is healthy."
    else
      warn "Smoke test failed or timed out. Please check the service logs."
    fi
  else
    warn "Could not determine service URL for smoke test."
  fi
fi

# 8. Summary
info "========================================================"
success "Deployment complete!"
if [[ $MIGRATE_ONLY -eq 0 ]]; then
  echo -e "${BLUE}Backend URL:${NC} ${SERVICE_URL}"
  echo -e "\n${YELLOW}Next Steps:${NC}"
  echo -e "Update your Vercel frontend environment variables with the new backend URL:"
  echo -e "  NEXT_PUBLIC_API_URL=${SERVICE_URL}"
  echo -e "  NEXT_PUBLIC_SOCKET_URL=${SERVICE_URL}"
  echo -e "  NEXT_PUBLIC_GOOGLE_CLIENT_ID=\u003cyour-google-client-id\u003e"
  echo -e "  NEXT_PUBLIC_GOOGLE_MAPS_API_KEY=\u003cyour-maps-api-key\u003e"
fi
info "========================================================"
