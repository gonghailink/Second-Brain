import copy
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import refetch_check as rc


def good():
    return {
        "fetched_at": "2026-12-24T19:41:00+08:00",
        "executor": "chair",
        "gates": {"execute": True, "i_am_chair": True},
        "workflow": "ci.yml", "status": "queued", "per_page": 100,
        "pages": 3, "total_count": 250, "listed": 250, "unlisted": 0,
        "baseline_queued": 809, "delta_vs_baseline": -559,
        "latest_main_id": 900,
        "candidate_ids": list(range(1, 248)),
        "candidate_rows": [{"id": 1, "head_branch": "feat/x"}],
        "keep_latest_main": 1, "keep_v_star_ids": [901],
        "keep_other": [{"id": 902, "reason": "manual_hold"}],
        "review_conclusion": None,
        "cancel_authorized": False, "cancel_order": None,
        "disposition_trace": False, "synthetic": False, "price": None,
    }


class RefetchCheckTest(unittest.TestCase):
    def test_good_ready_not_authorized_not_green(self):
        r = rc.check(good())
        self.assertEqual(r["verdict"], "pass")
        self.assertTrue(r["ready_to_present"])
        self.assertFalse(r["cancel_authorized"])
        self.assertFalse(r["ci_green"])
        self.assertEqual(r["candidate_count"], 247)

    def test_incomplete_pending_and_review_pass_invalid(self):
        d = good(); d.update(listed=200, unlisted=50)
        d["candidate_ids"] = list(range(1, 198))
        self.assertEqual(rc.check(d)["verdict"], "pending")
        d["review_conclusion"] = "行"
        self.assertEqual(rc.check(d)["verdict"], "invalid")

    def test_reconcile_mismatch(self):
        d = good(); d["unlisted"] = 5
        self.assertIn("unlisted_mismatch", rc.check(d)["errors"])
        d = good(); d["delta_vs_baseline"] = 0
        self.assertIn("delta_mismatch", rc.check(d)["errors"])
        d = good(); d["pages"] = 2
        self.assertIn("pages_insufficient_for_total", rc.check(d)["errors"])

    def test_double_gate_and_executor(self):
        d = good(); d["gates"] = {"execute": True}
        self.assertIn("double_gate_missing", rc.check(d)["errors"])
        d = good(); d["executor"] = "liudi"
        self.assertIn("executor_must_be_chair", rc.check(d)["errors"])

    def test_latest_and_vstar_not_in_candidates(self):
        d = good(); d["candidate_ids"][0] = 900
        self.assertIn("latest_main_in_candidates", rc.check(d)["errors"])
        d = good(); d["candidate_rows"] = [{"id": 1, "head_branch": "v1.0"}]
        self.assertIn("v_star_in_candidates", rc.check(d)["errors"])

    def test_classification_sum_and_overlap(self):
        d = good(); d["candidate_ids"] = d["candidate_ids"][:-1]
        self.assertIn("classification_sum_mismatch", rc.check(d)["errors"])
        d = good(); d["keep_v_star_ids"] = [1]
        self.assertIn("candidate_keep_overlap", rc.check(d)["errors"])

    def test_keep_other_needs_reason(self):
        d = good(); d["keep_other"] = [{"id": 902, "reason": ""}]
        self.assertIn("keep_other_without_reason", rc.check(d)["errors"])

    def test_cancel_needs_separate_chair_order(self):
        d = good(); d["cancel_authorized"] = True
        self.assertIn("cancel_authorized_without_chair_order",
                      rc.check(d)["errors"])
        d["cancel_order"] = {"issued_by": "chair",
                              "issued_at": "2026-12-24T20:00:00+08:00"}
        r = rc.check(d)
        self.assertEqual(r["verdict"], "pass")
        self.assertTrue(r["cancel_authorized"])
        d = good(); d["disposition_trace"] = True
        self.assertIn("disposition_without_chair_order",
                      rc.check(d)["errors"])

    def test_review_pending_and_bad(self):
        d = good(); d["review_conclusion"] = "待补"
        self.assertEqual(rc.check(d)["verdict"], "pending")
        d = good(); d["review_conclusion"] = "maybe"
        self.assertEqual(rc.check(d)["verdict"], "invalid")

    def test_synthetic_credential_price_drift(self):
        d = good(); d["synthetic"] = True
        self.assertEqual(rc.check(d)["verdict"], "synthetic_not_counted")
        d = good(); d["token"] = "x"
        r = rc.check(d)
        self.assertEqual(r["verdict"], "invalid")
        self.assertNotIn("x", json.dumps(r))
        d = good(); d["price"] = 1
        self.assertEqual(rc.check(d)["verdict"], "invalid")
        d = good(); d["baseline_queued"] = 800
        self.assertIn("baseline_drift", rc.check(d)["errors"])

    def test_cli_exit_codes(self):
        here = Path(__file__).parent / "refetch_check.py"
        dry = subprocess.run([sys.executable, "-B", str(here)],
                             capture_output=True, text=True)
        self.assertEqual(dry.returncode, 0)
        self.assertIn("dry-run-no-network", dry.stdout)
        with tempfile.TemporaryDirectory() as td:
            p = Path(td) / "r.json"
            p.write_text(json.dumps(good()), encoding="utf-8")
            ok = subprocess.run([sys.executable, "-B", str(here),
                                 "--fixture", str(p)],
                                capture_output=True, text=True)
            self.assertEqual(ok.returncode, 0, ok.stderr)
            bad = subprocess.run([sys.executable, "-B", str(here),
                                  "--fixture", str(Path(td) / "no.json")],
                                 capture_output=True, text=True)
            self.assertEqual(bad.returncode, 2)


if __name__ == "__main__":
    unittest.main()
