import unittest

from throttle_check import check


def ev(at, cost, decision, after):
    return {"at": at, "cost": cost, "declared_decision": decision,
            "declared_tokens_after": after}


def base():
    # cap10 refill2/min initial10: -6=4; +2-6=0; cost3 throttled
    # wait1.5 tokens0; +4-3=1
    return {"checked_at": "2026-12-24T21:00:00+08:00",
            "bucket_started_at": "2026-12-24T20:00:00+08:00",
            "bucket_capacity": 10, "refill_per_minute": 2,
            "initial_tokens": 10,
            "maximum_throttle_pct": 50, "maximum_wait_minutes": 5,
            "events": [
                ev("2026-12-24T20:00:00+08:00", 6, "admitted", 4),
                ev("2026-12-24T20:01:00+08:00", 6, "admitted", 0),
                ev("2026-12-24T20:01:00+08:00", 3, "throttled", 0),
                ev("2026-12-24T20:03:00+08:00", 3, "admitted", 1)],
            "declared_event_count": 4, "declared_admitted_count": 3,
            "declared_throttled_count": 1, "declared_throttle_pct": 25,
            "declared_final_tokens": 1,
            "synthetic": False, "price": None}


class ThrottleCheckTest(unittest.TestCase):
    def test_pass_token_bucket(self):
        r = check(base())
        self.assertEqual(r["verdict"], "pass", r)
        self.assertEqual(r["max_wait_minutes"], 1.5)
        self.assertEqual(r["final_tokens"], 1)
        self.assertFalse(r["ci_green"])

    def test_refill_capped_at_capacity(self):
        d = base()
        d["events"] = [ev("2026-12-24T20:30:00+08:00", 10,
                          "admitted", 0)]
        d.update(declared_event_count=1, declared_admitted_count=1,
                 declared_throttled_count=0, declared_throttle_pct=0,
                 declared_final_tokens=0)
        self.assertEqual(check(d)["verdict"], "pass", check(d))

    def test_declared_decision_mismatch(self):
        d = base(); d["events"][2]["declared_decision"] = "admitted"
        self.assertIn("event_2_declared_decision_mismatch",
                      check(d)["errors"])

    def test_declared_tokens_mismatch(self):
        d = base(); d["events"][0]["declared_tokens_after"] = 5
        self.assertIn("event_0_declared_tokens_after_mismatch",
                      check(d)["errors"])

    def test_throttle_pct_above_maximum_pending(self):
        d = base(); d["maximum_throttle_pct"] = 10
        r = check(d)
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("throttle_pct_above_maximum", r["pending"])

    def test_wait_above_maximum_pending(self):
        d = base(); d["maximum_wait_minutes"] = 1
        r = check(d)
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("wait_minutes_above_maximum", r["pending"])

    def test_cost_exceeds_capacity_pending(self):
        d = base()
        d["events"] = [ev("2026-12-24T20:00:00+08:00", 11,
                          "throttled", 10)]
        d.update(declared_event_count=1, declared_admitted_count=0,
                 declared_throttled_count=1, declared_throttle_pct=100,
                 declared_final_tokens=10, maximum_throttle_pct=None)
        r = check(d)
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("event_0_cost_exceeds_capacity", r["pending"])
        self.assertIsNone(r["max_wait_minutes"])

    def test_out_of_order_error(self):
        d = base()
        d["events"][3]["at"] = "2026-12-24T20:00:30+08:00"
        self.assertIn("event_3_out_of_order", check(d)["errors"])

    def test_future_error(self):
        d = base()
        d["events"][3]["at"] = "2026-12-24T22:00:00+08:00"
        self.assertIn("event_3_in_future", check(d)["errors"])

    def test_before_bucket_start_error(self):
        d = base()
        d["events"][0]["at"] = "2026-12-24T19:59:00+08:00"
        self.assertIn("event_0_before_bucket_start", check(d)["errors"])

    def test_initial_tokens_above_capacity(self):
        d = base(); d["initial_tokens"] = 11
        self.assertIn("initial_tokens_invalid", check(d)["errors"])

    def test_declared_totals_mismatch(self):
        d = base(); d["declared_throttled_count"] = 0
        self.assertIn("declared_throttled_count_mismatch",
                      check(d)["errors"])

    def test_missing_declared_total(self):
        d = base(); del d["declared_final_tokens"]
        self.assertIn("declared_final_tokens_missing", check(d)["errors"])

    def test_synthetic_and_price_and_scaling_claim(self):
        d = base(); d["synthetic"] = True; d["price"] = 1
        d["scaling_authorized"] = True
        errs = check(d)["errors"]
        self.assertIn("synthetic_not_counted", errs)
        self.assertIn("price_not_null", errs)
        self.assertIn("scaling_claimed_authorized", errs)

    def test_credential_rejected_not_echoed(self):
        d = base(); d["events"][0]["api_key"] = "x"
        r = check(d)
        self.assertEqual(r["errors"], ["credential_field_present"])

    def test_no_events_pending(self):
        d = base(); d["events"] = []
        d.update(declared_event_count=0, declared_admitted_count=0,
                 declared_throttled_count=0, declared_throttle_pct=0,
                 declared_final_tokens=10)
        r = check(d)
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("no_events", r["pending"])


if __name__ == "__main__":
    unittest.main()
