import copy
import unittest

from schedule_check import check


def base():
    return {
        "checked_at": "2026-12-24T21:00:00+08:00",
        "schedules": [{
            "id": "patrol", "cron": "*/30 * * * *", "enabled": True,
            "window_start_at": "2026-12-24T20:00:00+08:00",
            "window_end_at": "2026-12-24T21:00:00+08:00",
            "first_fire_at": "2026-12-24T20:00:00+08:00",
            "interval_minutes": 30,
            "fires_at": ["2026-12-24T20:00:20+08:00",
                         "2026-12-24T20:30:10+08:00",
                         "2026-12-24T21:00:00+08:00"],
        }],
        "maximum_drift_seconds": 60,
        "declared_schedule_count": 1,
        "declared_expected_count": 3,
        "declared_actual_count": 3,
        "declared_missing_count": 0,
        "synthetic": False, "price": None,
    }


class ScheduleCheckTest(unittest.TestCase):
    def test_pass(self):
        r = check(base())
        self.assertEqual(r["verdict"], "pass", r)
        self.assertEqual(r["max_drift_seconds"], 20.0)
        self.assertFalse(r["ci_green"])

    def test_missing_fire_pending_named(self):
        d = base()
        d["schedules"][0]["fires_at"] = d["schedules"][0]["fires_at"][:2]
        d["declared_actual_count"] = 2
        d["declared_missing_count"] = 1
        r = check(d)
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("missing_expected_fires", r["pending"])
        self.assertEqual(r["missing_ids"], ["patrol"])

    def test_off_grid_fire_error(self):
        d = base()
        d["schedules"][0]["fires_at"][1] = "2026-12-24T20:15:00+08:00"
        d["declared_missing_count"] = 1
        r = check(d)
        self.assertEqual(r["verdict"], "fail")
        self.assertIn("schedule_patrol_fire_off_grid", r["errors"])

    def test_cron_invalid_ranges(self):
        for cron in ("61 * * * *", "* 24 * * *", "* * 0 * *",
                     "* * * 13 *", "* * * * 8", "*/0 * * * *",
                     "* * * *", "a b c d e", "5-2 * * * *"):
            d = base()
            d["schedules"][0]["cron"] = cron
            self.assertIn("schedule_patrol_cron_invalid",
                          check(d)["errors"], cron)

    def test_cron_valid_forms(self):
        for cron in ("0 9 * * 1-5", "0,30 * * * *", "*/15 8-18 * * *",
                     "0 0 1 * *"):
            d = base()
            d["schedules"][0]["cron"] = cron
            self.assertNotIn("schedule_patrol_cron_invalid",
                             check(d)["errors"], cron)

    def test_disabled_but_fired_error(self):
        d = base()
        d["schedules"][0]["enabled"] = False
        d["declared_expected_count"] = 0
        r = check(d)
        self.assertIn("schedule_patrol_disabled_but_fired", r["errors"])

    def test_disabled_no_fires_pass(self):
        d = base()
        d["schedules"][0]["enabled"] = False
        d["schedules"][0]["fires_at"] = []
        d["declared_expected_count"] = 0
        d["declared_actual_count"] = 0
        self.assertEqual(check(d)["verdict"], "pass")

    def test_enabled_no_fires_pending(self):
        d = base()
        d["schedules"][0]["fires_at"] = []
        d["declared_actual_count"] = 0
        d["declared_missing_count"] = 3
        r = check(d)
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("schedule_patrol_enabled_but_no_fires", r["pending"])

    def test_duplicate_fire_error(self):
        d = base()
        d["schedules"][0]["fires_at"].append("2026-12-24T20:00:20+08:00")
        self.assertIn("schedule_patrol_duplicate_fires",
                      check(d)["errors"])

    def test_future_fire_error(self):
        d = base()
        d["schedules"][0]["fires_at"][2] = "2026-12-24T21:00:30+08:00"
        self.assertIn("schedule_patrol_fire_in_future", check(d)["errors"])

    def test_drift_above_maximum_pending(self):
        d = base()
        d["maximum_drift_seconds"] = 10
        r = check(d)
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("drift_above_maximum", r["pending"])

    def test_declared_mismatch(self):
        d = base()
        d["declared_expected_count"] = 2
        self.assertIn("declared_expected_count_mismatch",
                      check(d)["errors"])

    def test_synthetic_and_price_and_authorized(self):
        d = base()
        d["synthetic"] = True
        d["price"] = 1
        d["cancel_authorized"] = True
        r = check(d)
        for e in ("synthetic_not_counted", "price_not_null",
                  "cancel_claimed_authorized"):
            self.assertIn(e, r["errors"])

    def test_credential_rejected_not_echoed(self):
        d = base()
        d["schedules"][0]["token"] = "x"
        r = check(d)
        self.assertEqual(r["errors"], ["credential_field_present"])

    def test_empty_pending(self):
        d = base()
        d["schedules"] = []
        d["declared_schedule_count"] = 0
        d["declared_expected_count"] = 0
        d["declared_actual_count"] = 0
        r = check(d)
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("no_schedules_in_receipt", r["pending"])

    def test_window_inverted_and_first_outside(self):
        d = base()
        d["schedules"][0]["first_fire_at"] = "2026-12-24T19:00:00+08:00"
        self.assertIn("schedule_patrol_first_fire_outside_window",
                      check(d)["errors"])

    def test_interval_invalid(self):
        d = copy.deepcopy(base())
        d["schedules"][0]["interval_minutes"] = 0
        self.assertIn("schedule_patrol_interval_minutes_invalid",
                      check(d)["errors"])


if __name__ == "__main__":
    unittest.main()
