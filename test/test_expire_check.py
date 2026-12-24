import unittest

from expire_check import check


def base():
    # a expired on ttl, b started before expiry, c still queued
    # within ttl, d started; expired 1/4 = 25%
    return {
        "checked_at": "2026-12-24T21:00:00+08:00",
        "jobs": [
            {"id": "a", "queued_at": "2026-12-24T19:00:00+08:00",
             "ttl_minutes": 60,
             "expires_at": "2026-12-24T20:00:00+08:00",
             "outcome": "expired",
             "expired_at": "2026-12-24T20:02:00+08:00",
             "started_at": None, "reason": "ttl_elapsed"},
            {"id": "b", "queued_at": "2026-12-24T20:00:00+08:00",
             "ttl_minutes": 60,
             "expires_at": "2026-12-24T21:00:00+08:00",
             "outcome": "started", "expired_at": None,
             "started_at": "2026-12-24T20:30:00+08:00",
             "reason": None},
            {"id": "c", "queued_at": "2026-12-24T20:30:00+08:00",
             "ttl_minutes": 60,
             "expires_at": "2026-12-24T21:30:00+08:00",
             "outcome": "still_queued", "expired_at": None,
             "started_at": None, "reason": None},
            {"id": "d", "queued_at": "2026-12-24T20:10:00+08:00",
             "ttl_minutes": 120,
             "expires_at": "2026-12-24T22:10:00+08:00",
             "outcome": "started", "expired_at": None,
             "started_at": "2026-12-24T20:40:00+08:00",
             "reason": None}],
        "maximum_expired_ratio_pct": 50.0,
        "maximum_expired_count": 2,
        "maximum_expiry_lag_minutes": 10.0,
        "declared_total_count": 4,
        "declared_expired_count": 1,
        "declared_started_count": 2,
        "declared_still_queued_count": 1,
        "declared_expired_ratio_pct": 25.0,
        "synthetic": False, "price": None}


class ExpireCheckTest(unittest.TestCase):
    def test_pass(self):
        r = check(base())
        self.assertEqual(r["verdict"], "pass", r)
        self.assertEqual(r["expired_ids"], ["a"])
        self.assertEqual(r["max_expiry_lag_minutes"], 2.0)
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])

    def test_expires_at_mismatch(self):
        d = base()
        d["jobs"][0]["expires_at"] = "2026-12-24T20:30:00+08:00"
        self.assertIn("job_a_expires_at_mismatch", check(d)["errors"])

    def test_premature_expiry(self):
        d = base()
        d["jobs"][0]["expired_at"] = "2026-12-24T19:59:00+08:00"
        self.assertIn("job_a_premature_expiry", check(d)["errors"])

    def test_expired_but_started(self):
        d = base()
        d["jobs"][0]["started_at"] = "2026-12-24T19:30:00+08:00"
        self.assertIn("job_a_expired_but_started", check(d)["errors"])

    def test_expired_reason_invalid(self):
        d = base(); d["jobs"][0]["reason"] = "manual"
        self.assertIn("job_a_reason_invalid", check(d)["errors"])

    def test_started_after_expiry(self):
        d = base()
        d["jobs"][1]["started_at"] = "2026-12-24T21:00:00+08:00"
        self.assertIn("job_b_started_after_expiry", check(d)["errors"])

    def test_overdue_still_queued_pending(self):
        d = base()
        d["jobs"][2]["queued_at"] = "2026-12-24T19:30:00+08:00"
        d["jobs"][2]["expires_at"] = "2026-12-24T20:30:00+08:00"
        r = check(d)
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("overdue_still_queued_not_expired", r["pending"])
        self.assertEqual(r["overdue_ids"], ["c"])

    def test_expired_ratio_pending(self):
        d = base(); d["maximum_expired_ratio_pct"] = 10.0
        r = check(d)
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("expired_ratio_above_maximum", r["pending"])

    def test_expired_count_pending(self):
        d = base(); d["maximum_expired_count"] = 0
        self.assertIn("expired_count_above_maximum",
                      check(d)["pending"])

    def test_expiry_lag_pending(self):
        d = base(); d["maximum_expiry_lag_minutes"] = 1.0
        r = check(d)
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("expiry_lag_above_maximum", r["pending"])

    def test_ttl_invalid(self):
        d = base(); d["jobs"][0]["ttl_minutes"] = 0
        self.assertIn("job_a_ttl_minutes_invalid", check(d)["errors"])
        d = base(); d["jobs"][0]["ttl_minutes"] = 999999
        self.assertIn("job_a_ttl_minutes_invalid", check(d)["errors"])

    def test_duplicate_ids(self):
        d = base(); d["jobs"][1]["id"] = "a"
        self.assertIn("duplicate_job_ids", check(d)["errors"])

    def test_declared_mismatch(self):
        d = base(); d["declared_expired_count"] = 2
        self.assertIn("declared_expired_count_mismatch",
                      check(d)["errors"])

    def test_no_jobs_pending(self):
        d = base(); d["jobs"] = []
        for k in ("declared_total_count", "declared_expired_count",
                  "declared_started_count",
                  "declared_still_queued_count",
                  "declared_expired_ratio_pct"):
            d[k] = 0
        r = check(d)
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("no_jobs_in_receipt", r["pending"])

    def test_future_times(self):
        d = base()
        d["jobs"][0]["expired_at"] = "2026-12-24T22:00:00+08:00"
        self.assertIn("job_a_expired_in_future", check(d)["errors"])

    def test_synthetic_price_credential_cancel(self):
        d = base(); d["synthetic"] = True
        self.assertIn("synthetic_not_counted", check(d)["errors"])
        d = base(); d["price"] = 1
        self.assertIn("price_not_null", check(d)["errors"])
        d = base(); d["nested"] = {"api_key": "x"}
        r = check(d)
        self.assertIn("credential_field_present", r["errors"])
        self.assertNotIn("x", str(r["errors"]))
        d = base(); d["cancel_authorized"] = True
        self.assertIn("cancel_claimed_authorized", check(d)["errors"])


if __name__ == "__main__":
    unittest.main()
