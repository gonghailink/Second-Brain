import copy
import unittest

from carry_check import check


def base():
    # opening a,b + arrivals c,d,e; completed a,c cancelled d
    # closing = {b,e}, ratio 2/5=40%
    return {
        "checked_at": "2026-12-24T21:00:00+08:00",
        "window_started_at": "2026-12-24T20:00:00+08:00",
        "window_ended_at": "2026-12-24T21:00:00+08:00",
        "opening_carry": [
            {"id": "a", "carried_from": "2026-12-24T19:00:00+08:00",
             "age_windows": 1},
            {"id": "b", "carried_from": "2026-12-24T18:00:00+08:00",
             "age_windows": 2}],
        "arrival_ids": ["c", "d", "e"],
        "completed_ids": ["a", "c"],
        "cancelled_ids": ["d"],
        "expired_ids": [],
        "declared_closing_carry_ids": ["b", "e"],
        "maximum_carry_ratio_pct": 50.0,
        "maximum_carry_age_windows": 3,
        "maximum_expired_count": 0,
        "declared_opening_count": 2,
        "declared_arrival_count": 3,
        "declared_completed_count": 2,
        "declared_cancelled_count": 1,
        "declared_expired_count": 0,
        "declared_closing_count": 2,
        "declared_carry_ratio_pct": 40.0,
        "synthetic": False, "price": None}


class CarryCheckTest(unittest.TestCase):
    def test_pass(self):
        r = check(base())
        self.assertEqual(r["verdict"], "pass", r)
        self.assertEqual(r["closing_carry_ids"], ["b", "e"])
        self.assertEqual(r["max_carry_age_windows"], 2)
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])

    def test_closing_mismatch(self):
        d = base(); d["declared_closing_carry_ids"] = ["b"]
        r = check(d)
        self.assertEqual(r["verdict"], "fail")
        self.assertIn("declared_closing_carry_mismatch", r["errors"])

    def test_opening_arrival_double_count(self):
        d = base(); d["arrival_ids"] = ["b", "c", "d", "e"]
        r = check(d)
        self.assertIn("opening_arrival_overlap_double_count", r["errors"])

    def test_disposed_overlap(self):
        d = base(); d["cancelled_ids"] = ["a"]
        r = check(d)
        self.assertIn("completed_cancelled_overlap", r["errors"])

    def test_disposed_not_in_roster(self):
        d = base(); d["completed_ids"] = ["a", "c", "zzz"]
        d["declared_completed_count"] = 3
        r = check(d)
        self.assertIn("completed_not_in_roster", r["errors"])

    def test_duplicate_ids(self):
        d = base(); d["arrival_ids"] = ["c", "c", "d", "e"]
        r = check(d)
        self.assertIn("arrival_ids_duplicate_ids", r["errors"])

    def test_carry_ratio_pending(self):
        d = base(); d["maximum_carry_ratio_pct"] = 30.0
        r = check(d)
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("carry_ratio_above_maximum", r["pending"])

    def test_stale_carry_pending(self):
        d = base(); d["opening_carry"][1]["age_windows"] = 9
        r = check(d)
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("stale_carry_age_above_maximum", r["pending"])

    def test_expired_above_maximum_pending(self):
        d = base()
        d["expired_ids"] = ["e"]
        d["declared_closing_carry_ids"] = ["b"]
        d["declared_expired_count"] = 1
        d["declared_closing_count"] = 1
        d["declared_carry_ratio_pct"] = 20.0
        r = check(d)
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("expired_count_above_maximum", r["pending"])

    def test_carried_from_not_before_window(self):
        d = base()
        d["opening_carry"][0]["carried_from"] = "2026-12-24T20:30:00+08:00"
        r = check(d)
        self.assertIn("opening_carry_0_carried_from_not_before_window",
                      r["errors"])

    def test_age_invalid(self):
        d = base(); d["opening_carry"][0]["age_windows"] = 0
        r = check(d)
        self.assertIn("opening_carry_0_age_windows_invalid", r["errors"])

    def test_window_in_future(self):
        d = base(); d["window_ended_at"] = "2026-12-24T22:00:00+08:00"
        r = check(d)
        self.assertIn("window_ended_in_future", r["errors"])

    def test_declared_count_mismatch(self):
        d = base(); d["declared_closing_count"] = 3
        r = check(d)
        self.assertIn("declared_closing_count_mismatch", r["errors"])

    def test_no_jobs_pending(self):
        d = base()
        for k in ("opening_carry", "arrival_ids", "completed_ids",
                  "cancelled_ids", "expired_ids",
                  "declared_closing_carry_ids"):
            d[k] = []
        for k in ("declared_opening_count", "declared_arrival_count",
                  "declared_completed_count", "declared_cancelled_count",
                  "declared_expired_count", "declared_closing_count",
                  "declared_carry_ratio_pct"):
            d[k] = 0
        r = check(d)
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("no_jobs_in_window", r["pending"])

    def test_synthetic_and_price_and_credential(self):
        d = base(); d["synthetic"] = True
        self.assertIn("synthetic_not_counted", check(d)["errors"])
        d = base(); d["price"] = 1
        self.assertIn("price_not_null", check(d)["errors"])
        d = base(); d["nested"] = {"api_key": "x"}
        r = check(d)
        self.assertIn("credential_field_present", r["errors"])
        self.assertNotIn("x", str(r["errors"]))

    def test_cancel_claimed(self):
        d = base(); d["cancel_authorized"] = True
        self.assertIn("cancel_claimed_authorized", check(d)["errors"])


if __name__ == "__main__":
    unittest.main()
