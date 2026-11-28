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
        with self.assertRaisesRegex(b.BaselineError, "one matching"):
            b.compare(live, [("v1", live), ("v2", live)])

    def test_reviewed_variant_is_scoped_to_one_prefix_and_only_the_functions_group(self):
        # Use independently verified fixtures so swapping the production tuple fails this test.
        version = "20261117090000"
        canonical = "7791bcff9b1fd6cf3e570c8adaaf622c7f308f85e1a3de4988114bc23ebd9c6b"
        hosted = "9632ea5beb574f3c5617423150a4391535ad7eb166de2d8819f9b202f38ca9c0"
        reference = {"functions": canonical, "grants": "same", "policies": "same"}
        live = {**reference, "functions": hosted}
        self.assertEqual(b.compare(live, [(version, reference)]), version)
        for prefix, expected, observed in (
            (b.VERSIONS[-2], reference, live),
            (version, live, reference),
            (version, {**reference, "functions": "a" * 64}, live),
            (version, reference, {**live, "functions": "b" * 64}),
            (version, reference, {**live, "policies": "changed"}),
            (version, reference, {**live, "extra group": "unexpected"}),
        ):
            with self.subTest(prefix=prefix, expected=expected, observed=observed), self.assertRaises(b.BaselineError):
                b.compare(observed, [(prefix, expected)])

    def test_record_and_retry_pass_the_observed_variant_to_the_transaction(self):
        version, canonical, hosted = b.REVIEWED_FUNCTION_VARIANT
        reference = {"functions": canonical, "grants": "same"}
        live = {**reference, "functions": hosted}
        rows = [{"version": item} for item in b.VERSIONS]
        with patch.object(b, "run", return_value="unused"), patch.object(b, "snapshot", return_value=live), \
             patch.object(b, "references", return_value=[(version, reference)]), \
             patch.object(b, "versions_on", side_effect=[[], b.VERSIONS, b.VERSIONS, b.VERSIONS]), \
             patch.object(b, "psql", side_effect=[json.dumps(rows), "", json.dumps(rows), ""]), \
             patch.object(b, "record_sql", wraps=b.record_sql) as guard:
            for _ in range(2):
                b.baseline("record", version)
                guard.assert_called_once_with(live, rows, b.VERSIONS)
                guard.reset_mock()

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

    def test_four_migrations_produce_the_reviewed_canonical_functions_hash(self):
        versions = b.versions_on(b.LOCAL)
        self.assertEqual(versions[:len(b.VERSIONS)], b.VERSIONS)
        if len(versions) > len(b.VERSIONS):
            self.skipTest("Later migrations may change function definitions.")
        self.assertEqual(self.reference["functions"], b.REVIEWED_FUNCTION_VARIANT[1])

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
