import copy
import json
import subprocess
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import approval_check as ac


def good():
    return {
        "checked_at": "2026-12-25T02:00:00+08:00",
        "workflow": "deploy.yml",
        "entries": [{
            "job": "deploy-prod", "environment": "production",
            "requires_approval": True,
            "approver_count": 3, "distinct_approver_count": 3,
            "declared_distinct_rate_pct": 100.0,
            "min_approvers": 2, "baseline_min_approvers": 2,
            "author_can_approve": False, "bypass_allowed": False,
            "approval_ttl_hours": 24, "baseline_approval_ttl_hours": 24,
            "observed_wait_hours": 1.5, "max_wait_hours": 12,
            "observed_at": "2026-12-25T00:00:00+08:00",
            "declared_age_hours": 2.0, "max_age_hours": 72,
        }],
        "declared_entry_count": 1, "declared_over_count": 0,
        "synthetic": False, "price": None,
    }


def mut(fn):
    r = copy.deepcopy(good())
    fn(r)
    return ac.check(r)


class ApprovalCheckTest(unittest.TestCase):
    def test_good_valid(self):
        r = ac.check(good())
        self.assertEqual(r["verdict"], "valid")
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])

    def test_not_object(self):
        self.assertEqual(ac.check([])["verdict"], "invalid")

    def test_credential_rejected_no_echo(self):
        r = mut(lambda x: x["entries"][0].update(approval_token="s3cr3t"))
        self.assertEqual(r["verdict"], "invalid")
        self.assertNotIn("s3cr3t", json.dumps(r))

    def test_synthetic(self):
        self.assertIn("synthetic_not_false",
                      mut(lambda x: x.update(synthetic=True))["errors"])

    def test_price(self):
        self.assertIn("price_not_null",
                      mut(lambda x: x.update(price=1))["errors"])

    def test_ci_green_claimed(self):
        r = mut(lambda x: x.update(ci_green=True))
        self.assertIn("ci_green_claimed", r["errors"])
        self.assertFalse(r["ci_green"])

    def test_cancel_claimed(self):
        r = mut(lambda x: x.update(cancel_authorized=True))
        self.assertIn("cancel_authorized_claimed", r["errors"])
        self.assertFalse(r["cancel_authorized"])

    def test_workflow_invalid(self):
        self.assertIn("workflow_invalid",
                      mut(lambda x: x.update(workflow="x.txt"))["errors"])

    def test_entries_empty_pending(self):
        def f(x):
            x["entries"] = []
            x["declared_entry_count"] = 0
        r = mut(f)
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("entries_empty_no_evidence", r["pending"])

    def test_job_duplicate(self):
        def f(x):
            x["entries"].append(copy.deepcopy(x["entries"][0]))
            x["declared_entry_count"] = 2
        self.assertTrue(any("duplicate" in e for e in mut(f)["errors"]))

    def test_environment_whitelist(self):
        self.assertTrue(any("environment" in e for e in mut(
            lambda x: x["entries"][0].update(environment="prod"))["errors"]))

    def test_production_without_approval_over(self):
        def f(x):
            x["entries"][0]["requires_approval"] = False
            x["declared_over_count"] = 1
        r = mut(f)
        self.assertEqual(r["over_count"], 1)
        self.assertTrue(any("production_without_approval" in p
                            for p in r["pending"]))

    def test_staging_without_approval_ok(self):
        def f(x):
            x["entries"][0]["environment"] = "staging"
            x["entries"][0]["requires_approval"] = False
            x["entries"][0]["min_approvers"] = 0
            x["entries"][0]["baseline_min_approvers"] = 0
        self.assertEqual(mut(f)["verdict"], "valid")

    def test_distinct_exceeds(self):
        self.assertTrue(any("distinct_exceeds" in e for e in mut(
            lambda x: x["entries"][0].update(
                distinct_approver_count=4))["errors"]))

    def test_distinct_rate_mismatch(self):
        def f(x):
            x["entries"][0]["distinct_approver_count"] = 2
            x["entries"][0]["declared_distinct_rate_pct"] = 100.0
        self.assertTrue(any("distinct_rate_mismatch" in e
                            for e in mut(f)["errors"]))

    def test_bool_count_invalid(self):
        self.assertTrue(any("approver_count_invalid" in e for e in mut(
            lambda x: x["entries"][0].update(approver_count=True))["errors"]))

    def test_no_approvers_over(self):
        def f(x):
            e = x["entries"][0]
            e["approver_count"] = 0
            e["distinct_approver_count"] = 0
            e["declared_distinct_rate_pct"] = 0.0
            x["declared_over_count"] = 1
        r = mut(f)
        self.assertEqual(r["over_count"], 1)

    def test_min_approvers_too_lax(self):
        r = mut(lambda x: x["entries"][0].update(min_approvers=1))
        self.assertTrue(any("min_approvers_too_lax" in p
                            for p in r["pending"]))

    def test_min_approvers_ratchet(self):
        r = mut(lambda x: x["entries"][0].update(
            baseline_min_approvers=3))
        self.assertTrue(any("ratchet" in p for p in r["pending"]))

    def test_below_min_over(self):
        def f(x):
            e = x["entries"][0]
            e["approver_count"] = 1
            e["distinct_approver_count"] = 1
            x["declared_over_count"] = 1
        self.assertEqual(mut(f)["over_count"], 1)

    def test_author_self_approve_over(self):
        def f(x):
            x["entries"][0]["author_can_approve"] = True
            x["declared_over_count"] = 1
        r = mut(f)
        self.assertEqual(r["over_count"], 1)
        self.assertTrue(any("author_can_approve" in p
                            for p in r["pending"]))

    def test_bypass_over(self):
        def f(x):
            x["entries"][0]["bypass_allowed"] = True
            x["declared_over_count"] = 1
        self.assertEqual(mut(f)["over_count"], 1)

    def test_ttl_too_lax(self):
        def f(x):
            x["entries"][0]["approval_ttl_hours"] = 100
            x["entries"][0]["baseline_approval_ttl_hours"] = 100
        self.assertTrue(any("ttl_too_lax" in p for p in mut(f)["pending"]))

    def test_ttl_ratchet(self):
        r = mut(lambda x: x["entries"][0].update(approval_ttl_hours=48))
        self.assertTrue(any("ttl_loosened" in p for p in r["pending"]))

    def test_wait_over(self):
        def f(x):
            x["entries"][0]["observed_wait_hours"] = 13
            x["declared_over_count"] = 1
        self.assertEqual(mut(f)["over_count"], 1)

    def test_wait_equal_ok(self):
        r = mut(lambda x: x["entries"][0].update(observed_wait_hours=12))
        self.assertEqual(r["verdict"], "valid")

    def test_max_wait_too_lax(self):
        def f(x):
            x["entries"][0]["max_wait_hours"] = 100
        self.assertTrue(any("max_wait_hours_too_lax" in p
                            for p in mut(f)["pending"]))

    def test_age_mismatch(self):
        self.assertTrue(any("age_mismatch" in e for e in mut(
            lambda x: x["entries"][0].update(
                declared_age_hours=9))["errors"]))

    def test_stale_pending(self):
        r = mut(lambda x: x["entries"][0].update(max_age_hours=1))
        self.assertTrue(any("stale" in p for p in r["pending"]))

    def test_future_observed(self):
        def f(x):
            x["entries"][0]["observed_at"] = "2026-12-25T03:00:00+08:00"
            x["entries"][0]["declared_age_hours"] = -1.0
        self.assertTrue(any("future" in e for e in mut(f)["errors"]))

    def test_declared_counts_mismatch(self):
        r = mut(lambda x: x.update(declared_over_count=5))
        self.assertIn("declared_over_count_mismatch", r["errors"])

    def test_no_network_imports(self):
        src = Path(ac.__file__).read_text()
        for bad in ("urllib", "requests", "socket", "subprocess"):
            self.assertNotIn("import " + bad, src)

    def test_dry_run(self):
        out = subprocess.run([sys.executable, "-B", ac.__file__],
                             capture_output=True, text=True)
        self.assertEqual(out.returncode, 1)
        body = json.loads(out.stdout)
        self.assertEqual(body["note"], "dry-run-no-network")
        self.assertFalse(body["ci_green"])
        self.assertFalse(body["cancel_authorized"])
        self.assertIsNone(body["price"])


if __name__ == "__main__":
    unittest.main()
