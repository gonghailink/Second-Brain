import copy
import unittest

from visual_check import check, main


def good():
    return {
        "checked_at": "2026-12-25T02:00:00+08:00",
        "workflow": "ci.yml",
        "entries": [{
            "target": "cockpit", "tool": "playwright",
            "viewport_width": 1440, "viewport_height": 900,
            "snapshots_total": 120, "snapshots_changed": 2,
            "snapshots_approved": 2, "snapshots_rejected": 0,
            "declared_change_rate_pct": 2 * 100.0 / 120,
            "declared_unapproved_count": 0,
            "diff_threshold_pct": 0.1,
            "baseline_diff_threshold_pct": 0.1,
            "max_changed": 5, "baseline_max_changed": 5,
            "scanned_at": "2026-12-25T00:00:00+08:00",
            "declared_age_hours": 2.0, "max_age_hours": 24,
        }],
        "declared_entry_count": 1, "declared_over_count": 0,
        "synthetic": False, "price": None,
    }


class VisualCheckTest(unittest.TestCase):
    def test_ok(self):
        r = check(good())
        self.assertEqual(r["verdict"], "ok")
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])

    def test_not_object(self):
        self.assertEqual(check([])["verdict"], "invalid")

    def test_credential_rejected(self):
        d = good(); d["entries"][0]["visual_token"] = "x"
        self.assertIn("credential_field_present", check(d)["errors"])

    def test_synthetic(self):
        d = good(); d["synthetic"] = True
        self.assertIn("synthetic_not_false", check(d)["errors"])

    def test_price(self):
        d = good(); d["price"] = 1
        self.assertIn("price_not_null", check(d)["errors"])

    def test_green_claimed(self):
        d = good(); d["ci_green"] = True
        self.assertIn("ci_green_claimed", check(d)["errors"])

    def test_cancel_claimed(self):
        d = good(); d["cancel_authorized"] = True
        self.assertIn("cancel_authorized_claimed", check(d)["errors"])

    def test_empty_pending(self):
        d = good(); d["entries"] = []
        d["declared_entry_count"] = 0
        r = check(d)
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("no_visual_entries", r["pending"])

    def test_duplicate_target(self):
        d = good()
        d["entries"].append(copy.deepcopy(d["entries"][0]))
        d["declared_entry_count"] = 2
        self.assertTrue(any("duplicate_target" in e
                            for e in check(d)["errors"]))

    def test_tool_invalid(self):
        d = good(); d["entries"][0]["tool"] = "nope"
        self.assertTrue(any("tool_invalid" in e
                            for e in check(d)["errors"]))

    def test_viewport_invalid(self):
        d = good(); d["entries"][0]["viewport_width"] = 100
        self.assertTrue(any("viewport_width_invalid" in e
                            for e in check(d)["errors"]))

    def test_bool_count(self):
        d = good(); d["entries"][0]["snapshots_changed"] = True
        self.assertTrue(any("snapshots_changed_invalid" in e
                            for e in check(d)["errors"]))

    def test_snapshots_too_few(self):
        d = good(); e = d["entries"][0]
        e["snapshots_total"] = 5; e["snapshots_changed"] = 0
        e["snapshots_approved"] = 0
        e["declared_change_rate_pct"] = 0.0
        self.assertTrue(any("snapshots_too_few" in x
                            for x in check(d)["pending"]))

    def test_changed_over_total(self):
        d = good(); e = d["entries"][0]
        e["snapshots_changed"] = 999
        e["snapshots_approved"] = 999
        e["declared_change_rate_pct"] = 999 * 100.0 / 120
        e["max_changed"] = 1000; e["baseline_max_changed"] = 1000
        self.assertTrue(any("changed_over_total" in x
                            for x in check(d)["errors"]))

    def test_approved_rejected_over_changed(self):
        d = good(); d["entries"][0]["snapshots_approved"] = 3
        self.assertTrue(any("approved_rejected_over_changed" in e
                            for e in check(d)["errors"]))

    def test_unapproved_mismatch_hides(self):
        d = good(); e = d["entries"][0]
        e["snapshots_approved"] = 1
        self.assertTrue(any("declared_unapproved_mismatch" in x
                            for x in check(d)["errors"]))

    def test_unapproved_pending(self):
        d = good(); e = d["entries"][0]
        e["snapshots_approved"] = 1
        e["declared_unapproved_count"] = 1
        r = check(d)
        self.assertEqual(r["verdict"], "pending")
        self.assertTrue(any("unapproved_changes_present" in x
                            for x in r["pending"]))

    def test_rejected_pending(self):
        d = good(); e = d["entries"][0]
        e["snapshots_approved"] = 1; e["snapshots_rejected"] = 1
        self.assertTrue(any("rejected_changes_present" in x
                            for x in check(d)["pending"]))

    def test_change_rate_mismatch(self):
        d = good(); d["entries"][0]["declared_change_rate_pct"] = 9.9
        self.assertTrue(any("change_rate_mismatch" in e
                            for e in check(d)["errors"]))

    def test_threshold_zero_brittle(self):
        d = good(); e = d["entries"][0]
        e["diff_threshold_pct"] = 0
        e["baseline_diff_threshold_pct"] = 0
        self.assertTrue(any("threshold_zero" in x
                            for x in check(d)["pending"]))

    def test_threshold_too_lax(self):
        d = good(); e = d["entries"][0]
        e["diff_threshold_pct"] = 10
        e["baseline_diff_threshold_pct"] = 10
        self.assertTrue(any("diff_threshold_too_lax" in x
                            for x in check(d)["pending"]))

    def test_threshold_ratchet_broken(self):
        d = good(); d["entries"][0]["diff_threshold_pct"] = 0.5
        self.assertTrue(any("threshold_loosened_ratchet" in x
                            for x in check(d)["pending"]))

    def test_changed_over_threshold_and_over_count(self):
        d = good(); e = d["entries"][0]
        e["max_changed"] = 1; e["baseline_max_changed"] = 1
        d["declared_over_count"] = 1
        r = check(d)
        self.assertEqual(r["over_count"], 1)
        self.assertTrue(any("changed_over_threshold" in x
                            for x in r["pending"]))

    def test_over_count_mismatch_hides(self):
        d = good(); e = d["entries"][0]
        e["max_changed"] = 1; e["baseline_max_changed"] = 1
        self.assertIn("declared_over_count_mismatch",
                      check(d)["errors"])

    def test_max_changed_ratchet_broken(self):
        d = good(); d["entries"][0]["max_changed"] = 9
        self.assertTrue(any("max_changed_loosened_ratchet" in x
                            for x in check(d)["pending"]))

    def test_scan_stale(self):
        d = good(); d["entries"][0]["max_age_hours"] = 1
        self.assertTrue(any("scan_stale" in x
                            for x in check(d)["pending"]))

    def test_scanned_in_future(self):
        d = good()
        d["entries"][0]["scanned_at"] = "2026-12-25T03:00:00+08:00"
        self.assertTrue(any("in_future" in e
                            for e in check(d)["errors"]))

    def test_age_mismatch(self):
        d = good(); d["entries"][0]["declared_age_hours"] = 5.0
        self.assertTrue(any("age_hours_mismatch" in e
                            for e in check(d)["errors"]))

    def test_entry_count_mismatch(self):
        d = good(); d["declared_entry_count"] = 2
        self.assertIn("declared_entry_count_mismatch",
                      check(d)["errors"])

    def test_dry_run(self):
        self.assertEqual(main([]), 1)

    def test_no_network_source(self):
        src = open("visual_check.py", encoding="utf-8").read()
        for bad in ("urllib", "requests", "socket", "subprocess"):
            self.assertNotIn(bad, src)


if __name__ == "__main__":
    unittest.main()
