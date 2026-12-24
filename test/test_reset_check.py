import unittest

from reset_check import check


def ev(at, units, idx, after):
    return {"at": at, "units": units, "declared_period_index": idx,
            "declared_period_usage_after": after}


def base():
    # 周期60分 quota100 起20:00 查22:30: 周期0用量70,
    # 21:00整点归周期1清零后25, 22:05周期2用量10;
    # 重置2次 跨3周期 末周期10 最高70% 下次重置23:00
    return {"checked_at": "2026-12-24T22:30:00+08:00",
            "period_started_at": "2026-12-24T20:00:00+08:00",
            "reset_interval_minutes": 60, "quota_per_period": 100,
            "maximum_usage_pct": 80,
            "events": [
                ev("2026-12-24T20:10:00+08:00", 30, 0, 30),
                ev("2026-12-24T20:50:00+08:00", 40, 0, 70),
                ev("2026-12-24T21:00:00+08:00", 25, 1, 25),
                ev("2026-12-24T22:05:00+08:00", 10, 2, 10)],
            "declared_event_count": 4, "declared_reset_count": 2,
            "declared_period_count": 3,
            "declared_final_period_usage": 10,
            "declared_max_period_usage_pct": 70,
            "declared_next_reset_at": "2026-12-24T23:00:00+08:00",
            "synthetic": False, "price": None}


class ResetCheckTest(unittest.TestCase):
    def test_pass_fixed_window_reset(self):
        r = check(base())
        self.assertEqual(r["verdict"], "pass", r)
        self.assertEqual(r["reset_count"], 2)
        self.assertEqual(r["next_reset_at"],
                         "2026-12-24T23:00:00+08:00")
        self.assertFalse(r["ci_green"])

    def test_boundary_event_belongs_to_new_period(self):
        r = check(base())
        self.assertEqual(r["events"][2]["period_index"], 1)
        self.assertEqual(r["events"][2]["period_usage_after"], 25)

    def test_carryover_after_reset_mismatch(self):
        d = base()
        d["events"][2]["declared_period_usage_after"] = 95
        self.assertIn("event_2_declared_period_usage_mismatch",
                      check(d)["errors"])

    def test_declared_period_index_mismatch(self):
        d = base(); d["events"][3]["declared_period_index"] = 1
        self.assertIn("event_3_declared_period_index_mismatch",
                      check(d)["errors"])

    def test_skipped_periods_still_reset_and_count(self):
        d = base()
        d["checked_at"] = "2026-12-25T01:30:00+08:00"
        d["events"] = [ev("2026-12-24T20:10:00+08:00", 30, 0, 30),
                       ev("2026-12-25T01:10:00+08:00", 5, 5, 5)]
        d.update(declared_event_count=2, declared_reset_count=5,
                 declared_period_count=6,
                 declared_final_period_usage=5,
                 declared_max_period_usage_pct=30,
                 declared_next_reset_at="2026-12-25T02:00:00+08:00")
        r = check(d)
        self.assertEqual(r["verdict"], "pass", r)
        self.assertEqual(r["reset_count"], 5)

    def test_period_usage_above_quota_pending(self):
        d = base(); d["events"][1]["units"] = 80
        d["events"][1]["declared_period_usage_after"] = 110
        d["declared_max_period_usage_pct"] = 110
        d["maximum_usage_pct"] = None
        r = check(d)
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("event_1_period_usage_above_quota", r["pending"])

    def test_max_usage_pct_above_maximum_pending(self):
        d = base(); d["maximum_usage_pct"] = 60
        r = check(d)
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("max_period_usage_pct_above_maximum",
                      r["pending"])

    def test_next_reset_mismatch(self):
        d = base()
        d["declared_next_reset_at"] = "2026-12-24T23:30:00+08:00"
        self.assertIn("declared_next_reset_at_mismatch",
                      check(d)["errors"])

    def test_reset_count_mismatch(self):
        d = base(); d["declared_reset_count"] = 1
        self.assertIn("declared_reset_count_mismatch",
                      check(d)["errors"])

    def test_out_of_order_error(self):
        d = base()
        d["events"][3]["at"] = "2026-12-24T20:55:00+08:00"
        self.assertIn("event_3_out_of_order", check(d)["errors"])

    def test_future_error(self):
        d = base()
        d["events"][3]["at"] = "2026-12-24T23:05:00+08:00"
        self.assertIn("event_3_in_future", check(d)["errors"])

    def test_before_period_start_error(self):
        d = base()
        d["events"][0]["at"] = "2026-12-24T19:59:00+08:00"
        self.assertIn("event_0_before_period_start", check(d)["errors"])

    def test_invalid_interval_and_quota(self):
        d = base(); d["reset_interval_minutes"] = 0
        d["quota_per_period"] = -1
        errs = check(d)["errors"]
        self.assertIn("reset_interval_minutes_invalid", errs)
        self.assertIn("quota_per_period_invalid", errs)

    def test_missing_declared_total(self):
        d = base(); del d["declared_final_period_usage"]
        self.assertIn("declared_final_period_usage_missing",
                      check(d)["errors"])

    def test_synthetic_and_price_and_cancel_claim(self):
        d = base(); d["synthetic"] = True; d["price"] = 1
        d["cancel_authorized"] = True
        errs = check(d)["errors"]
        self.assertIn("synthetic_not_counted", errs)
        self.assertIn("price_not_null", errs)
        self.assertIn("cancel_claimed_authorized", errs)

    def test_credential_rejected_not_echoed(self):
        d = base(); d["events"][0]["api_key"] = "x"
        r = check(d)
        self.assertEqual(r["errors"], ["credential_field_present"])

    def test_no_events_pending(self):
        d = base(); d["events"] = []
        d.update(declared_event_count=0,
                 declared_final_period_usage=0,
                 declared_max_period_usage_pct=0)
        r = check(d)
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("no_events", r["pending"])
        self.assertEqual(r["reset_count"], 2)


if __name__ == "__main__":
    unittest.main()
