import copy
import unittest

from types_check import check, main

BASE = {
    "checked_at": "2026-12-24T23:00:00+08:00",
    "workflow": "ci.yml",
    "entries": [
        {"event": "pull_request",
         "types": ["opened", "synchronize", "reopened"],
         "critical": True},
        {"event": "release", "types": ["published"],
         "critical": False},
    ],
    "declared_entry_count": 2, "declared_type_count": 4,
    "declared_critical_count": 1,
    "synthetic": False, "price": None,
}


def variant(entries, **kw):
    r = copy.deepcopy(BASE)
    r["entries"] = entries
    r["declared_entry_count"] = None
    r["declared_type_count"] = None
    r["declared_critical_count"] = None
    r.update(kw)
    return r


def entry(**kw):
    e = {"event": "pull_request",
         "types": ["opened", "synchronize", "reopened"],
         "critical": False}
    e.update(kw)
    return e


class TypesCheckTest(unittest.TestCase):
    def test_base_ok(self):
        r = check(copy.deepcopy(BASE))
        self.assertEqual(r["verdict"], "ok")
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])
        self.assertEqual(r["type_count"], 4)

    def test_types_on_push_unsupported(self):
        r = check(variant([entry(event="push", types=["opened"])]))
        self.assertEqual(r["verdict"], "invalid")
        self.assertIn("types_on_unsupported_event:push", r["errors"])

    def test_unknown_type_never_triggers(self):
        r = check(variant([entry(types=["opened", "syncronize"])]))
        self.assertEqual(r["verdict"], "invalid")
        self.assertIn(
            "type_unknown_for_event:pull_request:syncronize",
            r["errors"])

    def test_empty_types_never_runs(self):
        r = check(variant([entry(types=[])]))
        self.assertEqual(r["verdict"], "invalid")
        self.assertIn(
            "types_missing_or_empty_never_runs:pull_request",
            r["errors"])

    def test_critical_pr_missing_synchronize_pending(self):
        r = check(variant([entry(
            types=["opened", "reopened"], critical=True)]))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn(
            "critical_pr_check_missing_type_may_not_report:"
            "pull_request:synchronize", r["pending"])

    def test_noncritical_pr_subset_ok(self):
        r = check(variant([entry(types=["labeled"])]))
        self.assertEqual(r["verdict"], "ok")

    def test_critical_only_terminal_pending(self):
        r = check(variant([entry(
            event="issues", types=["closed"], critical=True)]))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn(
            "critical_check_only_terminal_types_never_gates:issues",
            r["pending"])

    def test_duplicate_event_and_type(self):
        r = check(variant([entry(types=["opened", "opened"]),
                           entry()]))
        self.assertEqual(r["verdict"], "invalid")
        self.assertIn("entry_duplicate:pull_request", r["errors"])
        self.assertIn(
            "type_duplicate:pull_request:opened", r["errors"])

    def test_expression_type_pending(self):
        r = check(variant([entry(types=["${{ inputs.t }}"])]))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn(
            "expression_type_unaudited:pull_request", r["pending"])

    def test_declared_count_bool_mismatch(self):
        r = check(variant([entry()], declared_type_count=True))
        self.assertEqual(r["verdict"], "invalid")
        self.assertIn("declared_type_count_mismatch", r["errors"])

    def test_synthetic_price_claim_credential(self):
        self.assertEqual(
            check(variant([entry()], synthetic=True))["verdict"],
            "synthetic_not_counted")
        self.assertEqual(
            check(variant([entry()], price=1))["verdict"], "invalid")
        self.assertEqual(
            check(variant([entry()], ci_green=True))["verdict"],
            "invalid")
        r = check(variant([entry()], token="x"))
        self.assertEqual(r["verdict"], "invalid")
        self.assertNotIn("x", str(r["errors"]))

    def test_empty_entries_pending_not_evidence(self):
        r = check(variant([]))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("entries_empty_not_evidence", r["pending"])

    def test_critical_not_bool(self):
        r = check(variant([entry(critical="yes")]))
        self.assertEqual(r["verdict"], "invalid")
        self.assertIn("critical_not_bool:pull_request", r["errors"])

    def test_main_dry_run(self):
        self.assertEqual(main([]), 0)


if __name__ == "__main__":
    unittest.main()
