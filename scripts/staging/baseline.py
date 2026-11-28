"""Identify a manually installed staging schema using an empty, runner-local reference."""
import argparse
import base64
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
from urllib.parse import parse_qs, unquote, urlsplit

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
LOCAL = "postgresql://postgres:postgres@127.0.0.1:54322/postgres"
MIGRATIONS = (
    "20261019000000_existing_schema",
    "20261019000100_supabase_backend",
    "20261117080000_trip_collaboration",
    "20261117090000_unread_trip_comments",
)
VERSIONS = [name.split("_", 1)[0] for name in MIGRATIONS]
CATALOG = (HERE / "baseline.sql").read_text().strip()
HISTORY = "supabase_migrations.schema_migrations"
# The manually installed SQL has formatting differences and one omitted comment. PostgreSQL 17
# token comparison confirmed all 15 routine bodies, declarations and owners match the migration.
# The tuple order is migration version, canonical functions hash, hosted functions hash.
REVIEWED_FUNCTION_VARIANT = (
    "20261117090000",
    "7791bcff9b1fd6cf3e570c8adaaf622c7f308f85e1a3de4988114bc23ebd9c6b",
    "9632ea5beb574f3c5617423150a4391535ad7eb166de2d8819f9b202f38ca9c0",
)


class BaselineError(Exception):
    pass


def run(args, *, label, env, sql=None):
    # A connection error or function body can contain credentials or application content.
    result = subprocess.run(args, input=sql, text=True, env=env, capture_output=True)
    if result.returncode:
        raise BaselineError(f"{label} failed (exit {result.returncode}).")
    return result.stdout.strip()


def clean_env():
    # Neither local psql nor the CLI constructing the reference needs staging secrets.
    return {key: value for key, value in os.environ.items()
            if key in {"PATH", "HOME", "TMPDIR", "LANG", "LC_ALL", "SYSTEMROOT", "XDG_CONFIG_HOME"}}


def psql(url, sql, *, label, read_only=True):
    settings = "SET search_path=pg_catalog; SET statement_timeout=60000; SET lock_timeout=5000;"
    if read_only:
        settings += " SET default_transaction_read_only=on;"
    target = urlsplit(url)
    endpoint = {
        "PGHOST": target.hostname, "PGPORT": str(target.port or 5432),
        "PGUSER": unquote(target.username or "postgres"), "PGPASSWORD": unquote(target.password or ""),
        "PGDATABASE": unquote(target.path[1:]), "PGSSLMODE": parse_qs(target.query).get("sslmode", ["disable"])[0],
    }
    # Keep the password out of argv and subprocess diagnostics.
    return run(["psql", "-X", "-qAt", "-w", "-v", "ON_ERROR_STOP=1"], label=label,
               env={**clean_env(), **endpoint, "PGCONNECT_TIMEOUT": "15"}, sql=settings + "\n" + sql)


def versions_on(url):
    exists = psql(url, f"SELECT to_regclass('{HISTORY}') IS NOT NULL;", label="History lookup")
    if exists == "f":
        return []
    if exists != "t":
        raise BaselineError("Unexpected migration history lookup result.")
    return psql(url, f"SELECT version FROM {HISTORY} ORDER BY version;",
                label="Migration history read").splitlines()


def snapshot(url):
    result = json.loads(psql(url, CATALOG + ";", label="Read schema catalog"))
    if not result or "relations" not in result:
        raise BaselineError("No application schema found.")
    return result


def references():
    empty = psql(LOCAL, """SELECT NOT EXISTS (SELECT FROM pg_class c
        WHERE c.relnamespace='public'::regnamespace AND c.relkind IN ('r','p','m','v','S','f')
          AND NOT EXISTS (SELECT FROM pg_depend d WHERE d.classid='pg_class'::regclass
            AND d.objid=c.oid AND d.deptype='e'));""", label="Check empty local reference")
    if empty != "t" or versions_on(LOCAL):
        raise BaselineError("Reference requires an empty runner-local database on port 54322.")
    with tempfile.TemporaryDirectory() as work:
        project = Path(work) / "supabase"
        migrations = project / "migrations"
        migrations.mkdir(parents=True)
        shutil.copyfile(ROOT / "supabase/config.toml", project / "config.toml")
        for index, name in enumerate(MIGRATIONS):
            filename = name + ".sql"
            shutil.copyfile(ROOT / "supabase/migrations" / filename, migrations / filename)
            # Only this fixed loopback database ever receives historical application DDL.
            run(["supabase", "db", "push", f"--remote={LOCAL}", "--workdir", work, "--yes", "--skip-vault"],
                label=f"Build local reference through {VERSIONS[index]}", env=clean_env())
            if versions_on(LOCAL) != VERSIONS[:index + 1]:
                raise BaselineError("Local migration history does not match the reference prefix.")
            yield VERSIONS[index], snapshot(LOCAL)


def compare(live, candidates):
    matches = []
    differences = []
    for version, reference in candidates:
        changed = sorted(k for k in live.keys() | reference.keys() if live.get(k) != reference.get(k))
        function_variant = (version, reference.get("functions"), live.get("functions"))
        if not changed or (changed == ["functions"] and function_variant == REVIEWED_FUNCTION_VARIANT):
            matches.append(version)
        else:
            differences.append(f"{version} ({', '.join(changed)})")
    if len(matches) != 1:
        raise BaselineError("Expected one matching historical prefix. Differing catalog groups: " + "; ".join(differences))
    return matches[0]


def encoded_json(value):
    return base64.b64encode(json.dumps(value).encode()).decode("ascii")


def record_sql(matched, rows, expected_versions):
    # Local CLI rows include its parsed statements. Carry them only as data, never executable SQL.
    return f"""
BEGIN ISOLATION LEVEL SERIALIZABLE;
SELECT pg_advisory_xact_lock(187560834, 1);
DO $baseline$
DECLARE actual jsonb; history text[]; expected text[]; evidence jsonb;
BEGIN
  SELECT array_agg(value ORDER BY value) INTO expected
    FROM jsonb_array_elements_text(convert_from(decode('{encoded_json(expected_versions)}','base64'),'UTF8')::jsonb);
  evidence := convert_from(decode('{encoded_json(matched)}','base64'),'UTF8')::jsonb;
  SELECT candidate::jsonb INTO actual FROM ({CATALOG}) AS verified(candidate);
  IF actual IS DISTINCT FROM evidence THEN RAISE EXCEPTION 'schema changed'; END IF;
  CREATE SCHEMA IF NOT EXISTS supabase_migrations;
  CREATE TABLE IF NOT EXISTS {HISTORY} (version text PRIMARY KEY, statements text[], name text);
  LOCK TABLE {HISTORY} IN EXCLUSIVE MODE;
  SELECT array_agg(version ORDER BY version) INTO history FROM {HISTORY};
  IF history = expected THEN RETURN; END IF;
  IF history IS NOT NULL THEN RAISE EXCEPTION 'unexpected migration history'; END IF;
  INSERT INTO {HISTORY}(version, name, statements)
    SELECT version, name, statements FROM jsonb_to_recordset(
      convert_from(decode('{encoded_json(rows)}','base64'),'UTF8')::jsonb)
      AS migrated(version text, name text, statements text[]);
END $baseline$;
COMMIT;
"""


def baseline(mode, approved):
    url = run(["node", str(HERE / "check-db-url.mjs")], label="Validate staging database URL",
              env={**clean_env(), "SUPABASE_DB_URL": os.environ.get("SUPABASE_DB_URL", "")})
    live = snapshot(url)
    version = compare(live, references())
    prefix = VERSIONS[:VERSIONS.index(version) + 1]
    recorded = versions_on(url)
    if recorded and recorded != prefix:
        raise BaselineError("Recorded versions disagree with the identified prefix; history was not changed.")
    if mode == "record" and approved != version:
        raise BaselineError("The approved version does not match the current staging schema.")
    print(f"Verified historical prefix through {version} ({len(prefix)} migrations).", flush=True)
    if mode == "verify":
        return
    # VERSIONS contains only fixed, committed numeric identifiers.
    rows = json.loads(psql(LOCAL,
        f"SELECT jsonb_agg(to_jsonb(m) ORDER BY version) FROM {HISTORY} m WHERE version <= '{version}';",
        label="Read canonical CLI history rows"))
    if [r["version"] for r in rows] != prefix:
        raise BaselineError("Local history no longer matches the approved prefix.")
    # Recheck the exact observed catalog, including its original functions hash, inside the transaction.
    psql(url, record_sql(live, rows, prefix), label="Guarded history recording", read_only=False)
    if versions_on(url) != prefix:
        raise BaselineError("Recorded migration history could not be verified.")
    print(f"Recorded and verified {len(prefix)} history rows.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    commands.add_parser("verify")
    commands.add_parser("record").add_argument("version", choices=VERSIONS)
    args = parser.parse_args()
    try:
        baseline(args.command, getattr(args, "version", None))
    except (BaselineError, OSError, ValueError) as error:
        sys.exit(str(error))
