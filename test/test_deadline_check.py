import copy
import unittest

from deadline_check import check


def job(jid="a", outcome="met", finished="2026-12-24T10:30:00+08:00",
        ext=0, approved=None, reason=None,
        effective="2026-12-24T11:00:00+08:00"):
    return {"id": jid, "submitted_at": "2026-12-24T10:00:00+08:00",
            "deadline_minutes": 60,
            "original_deadline_at": "2026-12-24T11:00:00+08:00",
            "extension_minutes": ext,
            "extension_approved_at": approved,
            "extension_reason": reason,
            "effective_deadline_at": effective,
            "outcome": outcome, "finished_at": finished}


def receipt(jobs, **kw):
    total = len(jobs)
    met = sum(1 for j in jobs if j["outcome"] == "met")
    missed = sum(1 for j in jobs if j["outcome"] == "missed")
    unfin = sum(1 for j in jobs if j["outcome"] == "unfinished")
    r = {"checked_at": "2026-12-24T12:00:00+08:00", "jobs": jobs,
         "declared_total_count": total, "declared_met_count": met,
         "declared_missed_count": missed,
         "declared_unfinished_count": unfin,
         "declared_missed_ratio_pct": round(missed / total * 100, 3) if total else 0.0,
         "synthetic": False, "price": None}
    r.update(kw)
    return r


class DeadlineCheckTest(unittest.TestCase):
    def test_met_pass(self):
        r = check(receipt([job()]))
        self.assertEqual(r["verdict"], "pass")
        self.assertFalse(r["ci_green"])

    def test_missed_with_lag_pass_in_limits(self):
        r = check(receipt([job(outcome="missed",
                                finished="2026-12-24T11:20:00+08:00")],
                           maximum_missed_ratio_pct=100,
                           maximum_overdue_lag_minutes=30))
        self.assertEqual(r["verdict"], "pass")
        self.assertEqual(r["missed_ids"], ["a"])
        self.assertEqual(r["max_overdue_lag_minutes"], 20.0)

    def test_extension_before_deadline_pass(self):
        r = check(receipt([job(finished="2026-12-24T11:20:00+08:00",
                                ext=30,
                                approved="2026-12-24T10:50:00+08:00",
                                reason="runner_shortage",
                                effective="2026-12-24T11:30:00+08:00")]))
        self.assertEqual(r["verdict"], "pass")

    def test_extension_after_deadline_rejected(self):
        r = check(receipt([job(finished="2026-12-24T11:20:00+08:00",
                                ext=30,
                                approved="2026-12-24T11:05:00+08:00",
                                reason="late",
                                effective="2026-12-24T11:30:00+08:00")]))
        self.assertIn("job_a_extension_approved_after_deadline", r["errors"])

    def test_original_deadline_mismatch(self):
        j = job()
        j["original_deadline_at"] = "2026-12-24T12:00:00+08:00"
        j["effective_deadline_at"] = "2026-12-24T12:00:00+08:00"
        r = check(receipt([j]))
        self.assertIn("job_a_original_deadline_at_mismatch", r["errors"])

    def test_effective_deadline_mismatch(self):
        j = job(effective="2026-12-24T11:30:00+08:00")
        r = check(receipt([j]))
        self.assertIn("job_a_effective_deadline_at_mismatch", r["errors"])

    def test_met_but_late_rejected(self):
        r = check(receipt([job(finished="2026-12-24T11:01:00+08:00")]))
        self.assertIn("job_a_met_but_finished_after_deadline", r["errors"])

    def test_missed_but_on_time_rejected(self):
        r = check(receipt([job(outcome="missed")]))
        self.assertIn("job_a_missed_but_finished_by_deadline", r["errors"])

    def test_overdue_unfinished_pending_named(self):
        r = check(receipt([job(outcome="unfinished", finished=None)]))
        self.assertEqual(r["verdict"], "pending")
        self.assertEqual(r["overdue_ids"], ["a"])
        self.assertIn("overdue_unfinished_not_declared_missed", r["pending"])

    def test_unfinished_before_deadline_pending(self):
        r = check(receipt([job(outcome="unfinished", finished=None)],
                           checked_at="2026-12-24T10:30:00+08:00"))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("unfinished_before_deadline", r["pending"])

    def test_missed_ratio_above_maximum_pending(self):
        r = check(receipt([job(outcome="missed",
                                finished="2026-12-24T11:20:00+08:00")],
                           maximum_missed_ratio_pct=50))
        self.assertIn("missed_ratio_above_maximum", r["pending"])

    def test_overdue_lag_above_maximum_pending(self):
        r = check(receipt([job(outcome="missed",
                                finished="2026-12-24T11:20:00+08:00")],
                           maximum_overdue_lag_minutes=10))
        self.assertIn("overdue_lag_above_maximum", r["pending"])

    def test_extension_without_reason_rejected(self):
        r = check(receipt([job(ext=30,
                                approved="2026-12-24T10:50:00+08:00",
                                effective="2026-12-24T11:30:00+08:00")]))
        self.assertIn("job_a_extension_reason_missing", r["errors"])

    def test_duplicate_ids_and_declared_drift(self):
        r0 = receipt([job(), job()])
        r0["declared_total_count"] = 5
        r = check(r0)
        self.assertIn("duplicate_job_ids", r["errors"])
        self.assertIn("declared_total_count_mismatch", r["errors"])

    def test_synthetic_price_cancel_rejected(self):
        r = check(receipt([job()], synthetic=True, price=1,
                           cancel_authorized=True))
        self.assertIn("synthetic_not_counted", r["errors"])
        self.assertIn("price_not_null", r["errors"])
        self.assertIn("cancel_claimed_authorized", r["errors"])

    def test_credential_field_rejected_not_echoed(self):
        r0 = receipt([job()])
        r0["jobs"][0]["token"] = "x"
        r = check(r0)
        self.assertEqual(r["errors"], ["credential_field_present"])

    def test_no_jobs_pending(self):
        r = check(receipt([]))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("no_jobs_in_receipt", r["pending"])


if __name__ == "__main__":
    unittest.main()
