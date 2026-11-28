#!/usr/bin/env bash
set -euo pipefail

SUPABASE_DB_URL="$(node scripts/staging/check-db-url.mjs)"

# The first migrations were applied through the SQL editor. Do not replay them
# against shared data if the one-time, schema-verified baseline is missing.
PGDATABASE="$SUPABASE_DB_URL" PGCONNECT_TIMEOUT=15 psql -X -v ON_ERROR_STOP=1 <<'SQL'
DO $check$
BEGIN
  IF to_regclass('supabase_migrations.schema_migrations') IS NULL THEN
    RAISE EXCEPTION 'Missing verified migration baseline. See the staging runbook in CI_CD.md.';
  END IF;
  IF (SELECT count(*) FROM supabase_migrations.schema_migrations
      WHERE version IN ('20261019000000', '20261019000100')) <> 2 THEN
    RAISE EXCEPTION 'Existing staging schema needs a verified migration baseline. See CI_CD.md.';
  END IF;
  IF EXISTS (
    SELECT 1 FROM (VALUES
      ('20261117080000', to_regclass('public.trip_comments')),
      ('20261117090000', to_regclass('public.trip_comment_reads'))
    ) AS original(version, relation)
    WHERE (relation IS NOT NULL) <> EXISTS (
      SELECT 1 FROM supabase_migrations.schema_migrations h WHERE h.version = original.version
    )
  ) THEN
    RAISE EXCEPTION 'Staging schema and recorded migrations disagree. Reconcile history before deploying.';
  END IF;
END $check$;
SQL

# Direct database target: no project linking, seeding, vault sync or reset.
supabase db push --remote="$SUPABASE_DB_URL" --skip-vault --yes
