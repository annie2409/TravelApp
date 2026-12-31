#!/usr/bin/env bash
# Import existing live resources into Terraform state before the first apply.
# Safe / idempotent-ish: re-running skips resources already in state.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT"

PROJECT_ID="${TF_VAR_project_id:-travel-app-505913}"
PROJECT_NUMBER="${GCP_PROJECT_NUMBER:-222399970616}"
COMPUTE_SA="firebase-app-hosting-compute@${PROJECT_ID}.iam.gserviceaccount.com"
AH_AGENT="service-${PROJECT_NUMBER}@gcp-sa-firebaseapphosting.iam.gserviceaccount.com"

import_if_missing() {
  local address="$1"
  local id="$2"
  if terraform state list 2>/dev/null | grep -Fxq "$address"; then
    echo "skip (in state): $address"
    return 0
  fi
  echo "import: $address"
  terraform import -input=false "$address" "$id"
}

echo "Project: $PROJECT_ID"
terraform init -input=false

APIS=(
  serviceusage.googleapis.com
  cloudresourcemanager.googleapis.com
  iam.googleapis.com
  iamcredentials.googleapis.com
  secretmanager.googleapis.com
  firebase.googleapis.com
  firebaseapphosting.googleapis.com
  run.googleapis.com
  cloudbuild.googleapis.com
  artifactregistry.googleapis.com
  storage.googleapis.com
  youtube.googleapis.com
  places.googleapis.com
  generativelanguage.googleapis.com
)

for api in "${APIS[@]}"; do
  import_if_missing \
    "google_project_service.required[\"${api}\"]" \
    "${PROJECT_ID}/${api}"
done

SECRETS=(
  NEXT_PUBLIC_SUPABASE_URL
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  YOUTUBE_DATA_API_KEY
  GEMINI_API_KEY
  EXPO_PUBLIC_WEB_ORIGIN
)

for secret in "${SECRETS[@]}"; do
  import_if_missing \
    "google_secret_manager_secret.managed[\"${secret}\"]" \
    "projects/${PROJECT_ID}/secrets/${secret}"
done

# Maps key may not exist yet — leave for apply to create the shell.
if gcloud secrets describe NEXT_PUBLIC_GOOGLE_MAPS_API_KEY --project="$PROJECT_ID" >/dev/null 2>&1; then
  import_if_missing \
    'google_secret_manager_secret.managed["NEXT_PUBLIC_GOOGLE_MAPS_API_KEY"]' \
    "projects/${PROJECT_ID}/secrets/NEXT_PUBLIC_GOOGLE_MAPS_API_KEY"
else
  echo "note: NEXT_PUBLIC_GOOGLE_MAPS_API_KEY not in GCP yet (apply will create shell)"
fi

APP_HOSTING_SECRETS=(
  NEXT_PUBLIC_SUPABASE_URL
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  YOUTUBE_DATA_API_KEY
  GEMINI_API_KEY
)

for secret in "${APP_HOSTING_SECRETS[@]}"; do
  import_if_missing \
    "google_secret_manager_secret_iam_member.app_hosting_accessor[\"${secret}\"]" \
    "projects/${PROJECT_ID}/secrets/${secret} roles/secretmanager.secretAccessor serviceAccount:${COMPUTE_SA}"
  import_if_missing \
    "google_secret_manager_secret_iam_member.app_hosting_viewer[\"${secret}\"]" \
    "projects/${PROJECT_ID}/secrets/${secret} roles/secretmanager.viewer serviceAccount:${COMPUTE_SA}"
  import_if_missing \
    "google_secret_manager_secret_iam_member.app_hosting_version_manager[\"${secret}\"]" \
    "projects/${PROJECT_ID}/secrets/${secret} roles/secretmanager.secretVersionManager serviceAccount:${AH_AGENT}"
done

echo
echo "Import pass complete. Next: terraform plan (expect empty or Maps secret create only)."
echo "Do not run terraform destroy against staging."
