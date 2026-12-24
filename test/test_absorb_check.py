import copy
import unittest

from absorb_check import check


def iv(start, dur=10, arr=0, canc=0, slots=2, avg=5, end=0):
    return {"started_at": start, "duration_minutes": dur,
            "arrivals": arr, "cancelled_superseded": canc,
            "effective_slots": slots, "avg_job_minutes": avg,
            "declared_backlog_end": end}


def base():
    # baseline 0; iv1 net10 cap4 ->6; iv2 net0 cap4 ->2; iv3 cap4 ->0
    return {"checked_at": "2026-12-24T21:00:00+08:00",
            "baseline_backlog": 0,
            "maximum_absorb_minutes": 60,
            "minimum_absorption_pct": 100,
            "intervals": [
                iv("2026-12-24T20:00:00+08:00", arr=12, canc=2, end=6),
                iv("2026-12-24T20:10:00+08:00", end=2),
                iv("2026-12-24T20:20:00+08:00", end=0)],
            "declared_interval_count": 3,
            "declared_net_arrivals": 10,
            "declared_peak_backlog": 6,
            "declared_final_backlog": 0,
            "declared_absorb_minutes": 30,
            "synthetic": False, "price": None}


class AbsorbCheckTest(unittest.TestCase):
    def test_pass_absorbed(self):
        r = check(base())
        self.assertEqual(r["verdict"], "pass", r)
        self.assertEqual(r["absorb_minutes"], 30)
        self.assertEqual(r["absorption_pct"], 100.0)
        self.assertFalse(r["ci_green"])

    def test_not_absorbed_pending(self):
        d = base(); d["intervals"] = d["intervals"][:2]
        d["declared_interval_count"] = 2
        d["declared_final_backlog"] = 2
        d["declared_absorb_minutes"] = None
        d["minimum_absorption_pct"] = None
        r = check(d)
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("not_absorbed_final_above_baseline", r["pending"])

    def test_declared_end_mismatch(self):
        d = base(); d["intervals"][0]["declared_backlog_end"] = 5
        self.assertIn("interval_0_declared_end_mismatch",
                      check(d)["errors"])

    def test_absorb_too_slow_pending(self):
        d = base(); d["maximum_absorb_minutes"] = 20
        r = check(d)
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("absorb_minutes_above_maximum", r["pending"])

    def test_absorption_pct_below_minimum(self):
        d = base(); d["intervals"] = d["intervals"][:2]
        d["declared_interval_count"] = 2
        d["declared_final_backlog"] = 2
        d["declared_absorb_minutes"] = None
        r = check(d)  # pct = (6-2)/6=66.7 < 100
        self.assertIn("absorption_pct_below_minimum", r["pending"])

    def test_zero_capacity_pending(self):
        d = base()
        d["intervals"] = [iv("2026-12-24T20:00:00+08:00",
                             arr=3, slots=0, end=3)]
        d.update(declared_interval_count=1, declared_net_arrivals=3,
                 declared_peak_backlog=3, declared_final_backlog=3,
                 declared_absorb_minutes=None,
                 minimum_absorption_pct=None)
        r = check(d)
        self.assertIn("interval_0_zero_capacity_with_backlog",
                      r["pending"])

    def test_overlap_error(self):
        d = base()
        d["intervals"][1]["started_at"] = "2026-12-24T20:05:00+08:00"
        self.assertIn("interval_1_overlaps_previous", check(d)["errors"])

    def test_gap_pending(self):
        d = base()
        d["intervals"][1]["started_at"] = "2026-12-24T20:15:00+08:00"
        d["intervals"][2]["started_at"] = "2026-12-24T20:25:00+08:00"
        self.assertIn("interval_1_gap_after_previous", check(d)["pending"])

    def test_future_error(self):
        d = base()
        d["intervals"][2]["started_at"] = "2026-12-24T22:00:00+08:00"
        self.assertIn("interval_2_in_future", check(d)["errors"])

    def test_cancelled_exceeds_available(self):
        d = base(); d["intervals"][0]["cancelled_superseded"] = 99
        self.assertTrue(any("cancelled_exceeds" in e
                            for e in check(d)["errors"]))

    def test_declared_totals_mismatch(self):
        d = base(); d["declared_peak_backlog"] = 99
        self.assertIn("declared_peak_backlog_mismatch", check(d)["errors"])

    def test_synthetic_and_price_and_cancel_claim(self):
        d = base(); d["synthetic"] = True; d["price"] = 1
        d["cancel_authorized"] = True
        errs = check(d)["errors"]
        self.assertIn("synthetic_not_counted", errs)
        self.assertIn("price_not_null", errs)
        self.assertIn("cancel_claimed_authorized", errs)

    def test_credential_rejected_not_echoed(self):
        d = base(); d["intervals"][0]["token"] = "x"
        r = check(d)
        self.assertEqual(r["errors"], ["credential_field_present"])

    def test_no_intervals_pending(self):
        d = base(); d["intervals"] = []
        d.update(declared_interval_count=0, declared_net_arrivals=0,
                 declared_peak_backlog=0, declared_final_backlog=0,
                 declared_absorb_minutes=0)
        r = check(d)
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("no_intervals", r["pending"])

    def test_baseline_nonzero_absorbs_to_baseline(self):
        d = base(); d["baseline_backlog"] = 2
        # iv1: 2+10-4=8; iv2: 4; iv3: 0 -> below baseline, absorbed
        for item, end in zip(d["intervals"], [8, 4, 0]):
            item["declared_backlog_end"] = end
        d.update(declared_peak_backlog=8, declared_final_backlog=0)
        r = check(d)
        self.assertEqual(r["verdict"], "pass", r)

    def test_second_rise_resets_absorb(self):
        d = base()
        d["intervals"].append(
            iv("2026-12-24T20:30:00+08:00", arr=6, end=2))
        d["intervals"].append(
            iv("2026-12-24T20:40:00+08:00", end=0))
        # iv4 cap4: 0+6-4=2 ; iv5: max(0,2-4)=0 absorb at 50
        d.update(declared_interval_count=5, declared_net_arrivals=16,
                 declared_absorb_minutes=50)
        r = check(d)
        self.assertEqual(r["verdict"], "pass", r)
        self.assertEqual(r["absorb_minutes"], 50)


if __name__ == "__main__":
    unittest.main()
