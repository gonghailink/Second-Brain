#!/usr/bin/env python3
import copy
import unittest

from log_retention_check import check, main


def good():
    return {
        "checked_at": "2026-12-24T23:00:00+08:00",
        "entries": [{
            "workflow": "ci.yml", "retention_days": 90,
            "failure_retention_days": 90,
            "archive_before_expiry": True,
            "archive_destination_kind": "object_storage",
            "deletion_mode": "auto",
            "last_purge_at": "2026-12-20T00:00:00+08:00",
            "oldest_log_age_days": 40,
        }],
        "declared_entry_count": 1, "declared_archive_count": 1,
        "synthetic": False, "price": None,
    }


def mutated(fn):
    r = copy.deepcopy(good())
    fn(r)
    return check(r)


class LogRetentionCheckTest(unittest.TestCase):
    def test_good_ok(self):
        r = check(good())
        self.assertEqual(r["verdict"], "ok")
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])

    def test_empty_pending(self):
        r = mutated(lambda x: x.update(
            entries=[], declared_entry_count=0, declared_archive_count=0))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("no_log_retention_entries", r["pending"])

    def test_retention_beyond_max(self):
        r = mutated(lambda x: x["entries"][0].update(retention_days=401))
        self.assertEqual(r["verdict"], "invalid")

    def test_retention_bool_rejected(self):
        r = mutated(lambda x: x["entries"][0].update(retention_days=True))
        self.assertEqual(r["verdict"], "invalid")

    def test_too_short_pending(self):
        def f(x):
            x["entries"][0].update(retention_days=3,
                                   oldest_log_age_days=2)
        self.assertEqual(mutated(f)["verdict"], "pending")

    def test_failure_kept_too_short(self):
        r = mutated(lambda x: x["entries"][0].update(
            failure_retention_days=7))
        self.assertEqual(r["verdict"], "pending")

    def test_failure_shorter_than_success(self):
        r = mutated(lambda x: x["entries"][0].update(
            failure_retention_days=30))
        self.assertIn("entry[0]_failure_kept_shorter_than_success",
                      r["pending"])

    def test_archive_without_destination(self):
        r = mutated(lambda x: x["entries"][0].update(
            archive_destination_kind="none"))
        self.assertEqual(r["verdict"], "invalid")

    def test_archive_to_artifact_pending(self):
        r = mutated(lambda x: x["entries"][0].update(
            archive_destination_kind="artifact"))
        self.assertEqual(r["verdict"], "pending")

    def test_short_retention_without_archive(self):
        def f(x):
            x["entries"][0].update(retention_days=14,
                                   failure_retention_days=14,
                                   archive_before_expiry=False,
                                   archive_destination_kind="none",
                                   oldest_log_age_days=10)
            x["declared_archive_count"] = 0
        r = mutated(f)
        self.assertIn("entry[0]_short_retention_without_archive",
                      r["pending"])

    def test_never_delete_invalid(self):
        r = mutated(lambda x: x["entries"][0].update(
            deletion_mode="never"))
        self.assertEqual(r["verdict"], "invalid")

    def test_manual_purge_pending(self):
        r = mutated(lambda x: x["entries"][0].update(
            deletion_mode="manual"))
        self.assertEqual(r["verdict"], "pending")

    def test_purge_in_future(self):
        r = mutated(lambda x: x["entries"][0].update(
            last_purge_at="2026-12-25T00:00:00+08:00"))
        self.assertEqual(r["verdict"], "invalid")

    def test_purge_stale(self):
        r = mutated(lambda x: x["entries"][0].update(
            last_purge_at="2026-01-01T00:00:00+08:00"))
        self.assertIn("entry[0]_purge_stale_beyond_retention", r["pending"])

    def test_auto_purge_never_recorded(self):
        r = mutated(lambda x: x["entries"][0].update(last_purge_at=None))
        self.assertEqual(r["verdict"], "pending")

    def test_oldest_beyond_retention(self):
        r = mutated(lambda x: x["entries"][0].update(
            oldest_log_age_days=120))
        self.assertEqual(r["verdict"], "invalid")

    def test_duplicate_workflow(self):
        def f(x):
            x["entries"].append(copy.deepcopy(x["entries"][0]))
            x["declared_entry_count"] = 2
            x["declared_archive_count"] = 2
        self.assertEqual(mutated(f)["verdict"], "invalid")

    def test_declared_counts_mismatch(self):
        r = mutated(lambda x: x.update(declared_archive_count=0))
        self.assertEqual(r["verdict"], "invalid")

    def test_credential_field_rejected(self):
        r = mutated(lambda x: x["entries"][0].update(archive_key="x"))
        self.assertEqual(r["verdict"], "invalid")
        self.assertNotIn("x", str(r["errors"]))

    def test_synthetic_and_claims_rejected(self):
        self.assertEqual(
            mutated(lambda x: x.update(synthetic=True))["verdict"],
            "invalid")
        self.assertEqual(
            mutated(lambda x: x.update(ci_green=True))["verdict"],
            "invalid")
        self.assertEqual(
            mutated(lambda x: x.update(price=1))["verdict"], "invalid")

    def test_dry_run(self):
        self.assertEqual(main([]), 1)


if __name__ == "__main__":
    unittest.main()
