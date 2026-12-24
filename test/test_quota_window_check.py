import copy
import unittest

from quota_window_check import check


def receipt():
    return {
        "checked_at": "2026-12-24T20:30:00+08:00",
        "near_limit_pct": 80,
        "windows": [
            {"window_id": "w-prev",
             "starts_at": "2026-12-24T19:00:00+08:00",
             "ends_at": "2026-12-24T20:00:00+08:00",
             "quota_units": 100, "used_units": 100,
             "declared_remaining": 0,
             "declared_utilization_pct": 100,
             "declared_status": "exhausted"},
            {"window_id": "w-cur",
             "starts_at": "2026-12-24T20:00:00+08:00",
             "ends_at": "2026-12-24T21:00:00+08:00",
             "quota_units": 100, "used_units": 50,
             "declared_remaining": 50,
             "declared_utilization_pct": 50,
             "declared_status": "ok"},
            {"window_id": "w-next",
             "starts_at": "2026-12-24T21:00:00+08:00",
             "ends_at": "2026-12-24T22:00:00+08:00",
             "quota_units": 100, "used_units": 0,
             "declared_remaining": 100,
             "declared_utilization_pct": 0,
             "declared_status": "ok"},
        ],
        "declared_window_count": 3,
        "declared_total_quota": 300,
        "declared_total_used": 150,
        "declared_total_remaining": 150,
        "declared_exhausted_count": 1,
        "declared_current_window_id": "w-cur",
        "declared_seconds_to_reset": 1800,
        "synthetic": False, "price": None,
    }


class QuotaWindowCheckTest(unittest.TestCase):
    def test_pass_current_ok(self):
        out = check(receipt())
        self.assertEqual(out["verdict"], "pass")
        self.assertEqual(out["current_window_id"], "w-cur")
        self.assertEqual(out["seconds_to_reset"], 1800)
        self.assertFalse(out["ci_green"])
        self.assertIsNone(out["price"])

    def test_current_exhausted_pending(self):
        r = receipt()
        r["windows"][1].update(used_units=100, declared_remaining=0,
                               declared_utilization_pct=100,
                               declared_status="exhausted")
        r.update(declared_total_used=200, declared_total_remaining=100,
                 declared_exhausted_count=2)
        out = check(r)
        self.assertEqual(out["verdict"], "pending")
        self.assertIn("current_window_exhausted", out["pending"])

    def test_current_near_limit_pending(self):
        r = receipt()
        r["windows"][1].update(used_units=85, declared_remaining=15,
                               declared_utilization_pct=85,
                               declared_status="near_limit")
        r.update(declared_total_used=185, declared_total_remaining=115)
        out = check(r)
        self.assertEqual(out["verdict"], "pending")
        self.assertIn("current_window_near_limit", out["pending"])

    def test_gap_pending(self):
        r = receipt()
        r["windows"][2].update(
            starts_at="2026-12-24T21:30:00+08:00",
            ends_at="2026-12-24T22:30:00+08:00")
        out = check(r)
        self.assertEqual(out["verdict"], "pending")
        self.assertIn("window_2_gap_after_previous", out["pending"])

    def test_overlap_fail(self):
        r = receipt()
        r["windows"][1]["starts_at"] = "2026-12-24T19:30:00+08:00"
        out = check(r)
        self.assertEqual(out["verdict"], "fail")
        self.assertIn("window_1_overlaps_previous", out["errors"])

    def test_used_exceeds_quota_fail(self):
        r = receipt()
        r["windows"][1].update(used_units=120, declared_remaining=0,
                               declared_utilization_pct=120,
                               declared_status="exhausted")
        r.update(declared_total_used=220, declared_total_remaining=80,
                 declared_exhausted_count=2)
        out = check(r)
        self.assertEqual(out["verdict"], "fail")
        self.assertIn("window_1_used_exceeds_quota", out["errors"])

    def test_future_window_used_fail(self):
        r = receipt()
        r["windows"][2].update(used_units=10, declared_remaining=90,
                               declared_utilization_pct=10)
        r.update(declared_total_used=160, declared_total_remaining=140)
        out = check(r)
        self.assertEqual(out["verdict"], "fail")
        self.assertIn("window_2_future_window_already_used",
                      out["errors"])

    def test_declared_remaining_mismatch(self):
        r = receipt()
        r["windows"][1]["declared_remaining"] = 49
        out = check(r)
        self.assertEqual(out["verdict"], "fail")
        self.assertIn("window_1_declared_remaining_mismatch",
                      out["errors"])

    def test_declared_status_mismatch(self):
        r = receipt()
        r["windows"][1]["declared_status"] = "near_limit"
        out = check(r)
        self.assertIn("window_1_declared_status_mismatch",
                      out["errors"])

    def test_declared_totals_mismatch(self):
        r = receipt()
        r["declared_total_used"] = 151
        out = check(r)
        self.assertIn("declared_total_used_mismatch", out["errors"])

    def test_no_current_window_pending(self):
        r = receipt()
        r["checked_at"] = "2026-12-24T23:00:00+08:00"
        r.update(declared_current_window_id=None,
                 declared_seconds_to_reset=None)
        out = check(r)
        self.assertEqual(out["verdict"], "pending")
        self.assertIn("no_current_window", out["pending"])

    def test_duplicate_id_fail(self):
        r = receipt()
        r["windows"][2]["window_id"] = "w-cur"
        out = check(r)
        self.assertIn("window_2_id_duplicate", out["errors"])

    def test_synthetic_not_counted(self):
        r = receipt(); r["synthetic"] = True
        out = check(r)
        self.assertEqual(out["verdict"], "fail")
        self.assertIn("synthetic_not_counted", out["errors"])

    def test_nested_credential_rejected(self):
        r = receipt()
        r["windows"][0]["token"] = "x"
        out = check(r)
        self.assertEqual(out["errors"], ["credential_field_present"])

    def test_price_and_claimed_authorization_fail(self):
        r = receipt()
        r.update(price=1, cancel_authorized=True,
                 scaling_authorized=True)
        out = check(r)
        self.assertIn("price_not_null", out["errors"])
        self.assertIn("cancel_claimed_authorized", out["errors"])
        self.assertIn("scaling_claimed_authorized", out["errors"])
        self.assertFalse(out["cancel_authorized"])
        self.assertFalse(out["scaling_authorized"])

    def test_naive_time_and_empty_pending(self):
        r = receipt()
        r["checked_at"] = "2026-12-24T20:30:00"
        out = check(r)
        self.assertIn("checked_at_invalid", out["errors"])
        r2 = copy.deepcopy(receipt())
        r2.update(windows=[], declared_window_count=0,
                  declared_total_quota=0, declared_total_used=0,
                  declared_total_remaining=0,
                  declared_exhausted_count=0,
                  declared_current_window_id=None,
                  declared_seconds_to_reset=None)
        out2 = check(r2)
        self.assertEqual(out2["verdict"], "pending")
        self.assertIn("no_windows", out2["pending"])


if __name__ == "__main__":
    unittest.main()
