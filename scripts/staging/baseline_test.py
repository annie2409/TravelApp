"""Use --local-db after loading all four migrations on an isolated CI runner."""
import json
import sys
import unittest
from unittest.mock import patch
import baseline as b


class PrefixTests(unittest.TestCase):
    def test_all_objects_must_match_one_prefix(self):
        live = {"functions": "a", "grants": "b"}
        candidates = [("v1", {"functions": "a"}), ("v2", live)]
        self.assertEqual(b.compare(live, candidates), "v2")
        with self.assertRaisesRegex(b.BaselineError, "grants"):
            b.compare({"functions": "a", "grants": "different"}, candidates)
        with self.assertRaisesRegex(b.BaselineError, "one exact"):
            b.compare(live, [("v1", live), ("v2", live)])

    def test_record_refuses_changed_approved_version_and_partial_history(self):
        schema = {"functions": "matched"}
        with patch.object(b, "run", return_value="unused"), patch.object(b, "snapshot", return_value=schema), \
             patch.object(b, "references", return_value=[(b.VERSIONS[1], schema)]), \
             patch.object(b, "versions_on", return_value=[]) as history, patch.object(b, "psql") as query:
            with self.assertRaisesRegex(b.BaselineError, "approved version"):
                b.baseline("record", b.VERSIONS[0])
            history.return_value = [b.VERSIONS[0]]
            with self.assertRaisesRegex(b.BaselineError, "disagree"):
                b.baseline("record", b.VERSIONS[1])
            query.assert_not_called()


LOCAL_TESTS = "--local-db" in sys.argv
if LOCAL_TESTS:
    sys.argv.remove("--local-db")


@unittest.skipUnless(LOCAL_TESTS, "requires the migrated runner-local database")
class CatalogTests(unittest.TestCase):
    def setUp(self):
        self.reference = b.snapshot(b.LOCAL)

    def test_transactional_drift(self):
        changes = {
            "functions": "ALTER FUNCTION public.my_profile() SECURITY INVOKER",
            "triggers": "ALTER TABLE public.messages DISABLE TRIGGER notify_message",
            "grants": "GRANT UPDATE(email) ON public.users TO anon",
            "policies": "ALTER POLICY app_realtime_read ON realtime.messages USING (false)",
            "indexes": "DROP INDEX public.trip_comments_trip_idx",
            "relations": "ALTER TABLE public.users DISABLE ROW LEVEL SECURITY",
            "columns": "ALTER TABLE public.users ADD COLUMN baseline_probe text",
        }
        for group, ddl in changes.items():
            with self.subTest(group=group):
                changed = b.psql(b.LOCAL, f"BEGIN; {ddl};\n{b.CATALOG};\nROLLBACK;",
                                 label=f"Rollback-only {group} test", read_only=False)
                self.assertNotEqual(self.reference[group], json.loads(changed)[group])
        self.assertEqual(self.reference, b.snapshot(b.LOCAL))

    def test_recording_is_atomic_and_idempotent(self):
        rows = json.loads(b.psql(b.LOCAL, f"SELECT jsonb_agg(to_jsonb(m) ORDER BY version) FROM {b.HISTORY} m;",
                                 label="Read test history"))
        expected = [r["version"] for r in rows]
        self.assertEqual(expected[:len(b.VERSIONS)], b.VERSIONS)
        guarded = b.record_sql(self.reference, rows, expected).split("DO $baseline$", 1)[1].rsplit("COMMIT;", 1)[0]
        guarded = "DO $baseline$" + guarded
        # Remove history solely inside the rollback-only transaction to exercise a first-time install.
        prefix = f"BEGIN; DELETE FROM {b.HISTORY};"
        result = b.psql(b.LOCAL, f"{prefix}\n{guarded}\n{guarded}\nSELECT count(*) FROM {b.HISTORY}; ROLLBACK;",
                        label="History repair test", read_only=False)
        self.assertEqual(result, str(len(rows)))
        with self.assertRaises(b.BaselineError):
            b.psql(b.LOCAL, f"{prefix} ALTER TABLE public.users DISABLE ROW LEVEL SECURITY;\n{guarded}\nROLLBACK;",
                   label="Mismatch must roll back", read_only=False)
        self.assertEqual(b.versions_on(b.LOCAL), expected)


if __name__ == "__main__":
    unittest.main()
