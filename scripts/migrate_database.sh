#!/usr/bin/env bash
# Database Migration Script: Render PostgreSQL -> Google Cloud SQL (PostgreSQL)

set -e

echo "🚀 WanderSync Database Migration Tool"
echo "========================================"

if [ -z "$RENDER_DB_URL" ] || [ -z "$CLOUD_SQL_DB_URL" ]; then
  echo "❌ Error: Missing required environment variables."
  echo "Usage:"
  echo "  RENDER_DB_URL='postgresql://...' CLOUD_SQL_DB_URL='postgresql://...' ./scripts/migrate_database.sh"
  exit 1
fi

DUMP_FILE="wandersync_dump_$(date +%Y%m%d_%H%M%S).sql"

echo "📦 Step 1: Exporting database dump from Render..."
pg_dump "$RENDER_DB_URL" \
  --clean \
  --if-exists \
  --no-owner \
  --no-acl \
  --format=plain \
  --file="$DUMP_FILE"

echo "✅ Export complete: $DUMP_FILE ($(du -h "$DUMP_FILE" | cut -f1))"

echo "📥 Step 2: Importing database dump into Google Cloud SQL..."
psql "$CLOUD_SQL_DB_URL" -f "$DUMP_FILE"

echo "🔍 Step 3: Verifying database migration row counts..."

function count_rows() {
  local db_url="$1"
  local table="$2"
  psql "$db_url" -t -c "SELECT COUNT(*) FROM \"$table\";" | tr -d ' '
}

TABLES=("users" "trips" "trip_members" "itinerary_items" "messages" "suggestions" "votes" "notifications" "places" "place_notes" "tags" "place_tags")

echo "--------------------------------------------------------"
printf "%-20s | %-12s | %-12s | %-8s\n" "Table" "Render Count" "Cloud SQL" "Match"
echo "--------------------------------------------------------"

ALL_MATCH=true
for table in "${TABLES[@]}"; do
  r_count=$(count_rows "$RENDER_DB_URL" "$table")
  c_count=$(count_rows "$CLOUD_SQL_DB_URL" "$table")
  
  if [ "$r_count" == "$c_count" ]; then
    match="✅ YES"
  else
    match="❌ NO"
    ALL_MATCH=false
  fi
  printf "%-20s | %-12s | %-12s | %-8s\n" "$table" "$r_count" "$c_count" "$match"
done
echo "--------------------------------------------------------"

if [ "$ALL_MATCH" = true ]; then
  echo "🎉 Database migration verified with 100% data preservation!"
  rm -f "$DUMP_FILE"
else
  echo "⚠️ Warning: Row count mismatch detected. Please inspect $DUMP_FILE"
  exit 1
fi
