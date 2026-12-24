import copy
import json
import pathlib
import tempfile
import unittest

import conclusion_check as cc


def receipt():
    return {
        "checked_at": "2026-12-25T02:00:00+08:00",
        "workflow": "ci.yml",
        "entries": [{
            "target": "build",
            "jobs_total": 10, "success": 9, "failure": 1,
            "cancelled": 0, "skipped": 0,
            "declared_success_rate_pct": 90.0,
            "declared_cancelled_share_pct": 0.0,
            "max_cancelled": 0,
            "min_success_rate_pct": 90,
            "baseline_min_success_rate_pct": 90,
            "max_skipped_share_pct": 10,
            "conclusions_scanned": ["success", "failure",
                                    "cancelled", "skipped"],
            "observed_at": "2026-12-25T00:00:00+08:00",
            "declared_age_hours": 2.0, "max_age_hours": 72,
        }],
        "declared_entry_count": 1, "declared_over_count": 0,
        "synthetic": False, "price": None,
    }


class ConclusionCheckTest(unittest.TestCase):
    def test_valid(self):
        r = cc.check(receipt())
        self.assertEqual(r["verdict"], "valid")
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])

    def test_accounting_mismatch(self):
        d = receipt(); d["entries"][0]["cancelled"] = 1
        d["entries"][0]["declared_cancelled_share_pct"] = 10.0
        d["declared_over_count"] = 1
        self.assertIn("entry0_conclusion_accounting_mismatch",
                      cc.check(d)["errors"])

    def test_zero_total(self):
        d = receipt(); e = d["entries"][0]
        e.update(jobs_total=0, success=0, failure=0)
        e["declared_success_rate_pct"] = 0.0
        self.assertIn("entry0_jobs_total_zero", cc.check(d)["errors"])

    def test_success_rate_mismatch(self):
        d = receipt()
        d["entries"][0]["declared_success_rate_pct"] = 100.0
        self.assertIn("entry0_declared_success_rate_mismatch",
                      cc.check(d)["errors"])

    def test_cancelled_share_mismatch(self):
        d = receipt()
        d["entries"][0]["declared_cancelled_share_pct"] = 5.0
        self.assertIn("entry0_declared_cancelled_share_mismatch",
                      cc.check(d)["errors"])

    def test_cancelled_over_cap(self):
        d = receipt(); e = d["entries"][0]
        e.update(success=8, cancelled=1)
        e["declared_success_rate_pct"] = 80.0
        e["declared_cancelled_share_pct"] = 10.0
        d["declared_over_count"] = 1
        r = cc.check(d)
        self.assertIn("entry0_cancelled_over_cap", r["pending"])
        self.assertEqual(r["over_count"], 1)

    def test_max_cancelled_too_lax(self):
        d = receipt(); d["entries"][0]["max_cancelled"] = 2
        self.assertIn("entry0_max_cancelled_too_lax",
                      cc.check(d)["pending"])

    def test_success_under_floor(self):
        d = receipt(); e = d["entries"][0]
        e.update(success=8, failure=2)
        e["declared_success_rate_pct"] = 80.0
        d["declared_over_count"] = 1
        self.assertIn("entry0_success_rate_under_floor",
                      cc.check(d)["pending"])

    def test_floor_too_lax_and_ratchet(self):
        d = receipt(); e = d["entries"][0]
        e["min_success_rate_pct"] = 80
        r = cc.check(d)
        self.assertIn("entry0_min_success_rate_too_lax", r["pending"])
        self.assertIn("entry0_success_ratchet_loosened", r["pending"])

    def test_skipped_over_cap(self):
        d = receipt(); e = d["entries"][0]
        e.update(success=8, failure=0, skipped=2)
        e["declared_success_rate_pct"] = 80.0
        d["declared_over_count"] = 1
        self.assertIn("entry0_skipped_share_over_cap",
                      cc.check(d)["pending"])

    def test_skipped_cap_too_lax(self):
        d = receipt(); d["entries"][0]["max_skipped_share_pct"] = 80
        self.assertIn("entry0_max_skipped_share_too_lax",
                      cc.check(d)["pending"])

    def test_scanned_unknown_duplicate_empty(self):
        d = receipt()
        d["entries"][0]["conclusions_scanned"] = ["success", "bogus"]
        self.assertIn("entry0_conclusions_scanned_unknown",
                      cc.check(d)["errors"])
        d = receipt()
        d["entries"][0]["conclusions_scanned"] = ["success", "success"]
        self.assertIn("entry0_conclusions_scanned_duplicate",
                      cc.check(d)["errors"])
        d = receipt(); d["entries"][0]["conclusions_scanned"] = []
        self.assertIn("entry0_conclusions_scanned_empty",
                      cc.check(d)["pending"])

    def test_bool_count_rejected(self):
        d = receipt(); d["entries"][0]["success"] = True
        self.assertIn("entry0_success_invalid", cc.check(d)["errors"])

    def test_duplicate_target(self):
        d = receipt()
        d["entries"].append(copy.deepcopy(d["entries"][0]))
        d["declared_entry_count"] = 2
        self.assertIn("entry1_target_duplicate", cc.check(d)["errors"])

    def test_empty_entries_pending(self):
        d = receipt(); d["entries"] = []
        d["declared_entry_count"] = 0
        self.assertIn("entries_empty_no_evidence",
                      cc.check(d)["pending"])

    def test_synthetic_price_claims(self):
        d = receipt(); d["synthetic"] = True
        self.assertIn("synthetic_not_false", cc.check(d)["errors"])
        d = receipt(); d["price"] = 1
        self.assertIn("price_not_null", cc.check(d)["errors"])
        d = receipt(); d["ci_green"] = True
        r = cc.check(d)
        self.assertIn("ci_green_claimed", r["errors"])
        self.assertFalse(r["ci_green"])
        d = receipt(); d["cancel_authorized"] = True
        r = cc.check(d)
        self.assertIn("cancel_authorized_claimed", r["errors"])
        self.assertFalse(r["cancel_authorized"])

    def test_credential_rejected(self):
        d = receipt(); d["entries"][0]["conclusion_token"] = "x"
        r = cc.check(d)
        self.assertEqual(r["errors"], ["credential_field_present"])

    def test_declared_counts_mismatch(self):
        d = receipt(); d["declared_entry_count"] = 2
        self.assertIn("declared_entry_count_mismatch",
                      cc.check(d)["errors"])
        d = receipt(); d["declared_over_count"] = 1
        self.assertIn("declared_over_count_mismatch",
                      cc.check(d)["errors"])

    def test_stale_and_future(self):
        d = receipt(); e = d["entries"][0]
        e["observed_at"] = "2026-12-20T00:00:00+08:00"
        e["declared_age_hours"] = 122.0
        self.assertIn("entry0_observation_stale", cc.check(d)["pending"])
        d = receipt(); e = d["entries"][0]
        e["observed_at"] = "2026-12-25T03:00:00+08:00"
        e["declared_age_hours"] = -1.0
        self.assertIn("entry0_observed_in_future", cc.check(d)["errors"])

    def test_age_mismatch(self):
        d = receipt(); d["entries"][0]["declared_age_hours"] = 1.0
        self.assertIn("entry0_declared_age_mismatch",
                      cc.check(d)["errors"])

    def test_main_dry_run_and_file(self):
        self.assertEqual(cc.main([]), 1)
        with tempfile.TemporaryDirectory() as td:
            p = pathlib.Path(td) / "r.json"
            p.write_text(json.dumps(receipt()))
            self.assertEqual(cc.main([str(p)]), 0)
            p.write_text("not json")
            self.assertEqual(cc.main([str(p)]), 2)

    def test_no_network_imports(self):
        src = pathlib.Path(cc.__file__).read_text()
        for bad in ("urllib", "requests", "socket", "subprocess"):
            self.assertNotIn("import " + bad, src)


if __name__ == "__main__":
    unittest.main()
