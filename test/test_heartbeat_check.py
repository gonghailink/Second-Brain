import copy
import unittest

from heartbeat_check import check


def good():
    return {
        "checked_at": "2026-12-25T00:10:00+08:00",
        "workflow": "ci.yml",
        "entries": [{
            "job": "build",
            "status": "running",
            "heartbeat_enabled": True,
            "heartbeat_interval_minutes": 5,
            "silence_threshold_minutes": 15,
            "last_heartbeat_at": "2026-12-25T00:08:00+08:00",
            "expected_duration_minutes": 60,
            "emits_progress": True,
            "alert_on_silence": True,
        }],
        "declared_entry_count": 1,
        "declared_silent_count": 0,
        "synthetic": False,
        "price": None,
    }


class HeartbeatCheckTest(unittest.TestCase):
    def test_good_ok(self):
        r = check(good())
        self.assertEqual(r["verdict"], "ok")
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])
        self.assertEqual(r["silent_count"], 0)

    def test_silent_job_pending_and_counted(self):
        d = good()
        d["entries"][0]["last_heartbeat_at"] = "2026-12-24T23:50:00+08:00"
        d["declared_silent_count"] = 1
        r = check(d)
        self.assertEqual(r["verdict"], "pending")
        self.assertEqual(r["silent_count"], 1)
        self.assertTrue(any("silent_job_stalled_suspect" in x
                            for x in r["pending"]))

    def test_silent_beyond_double_threshold(self):
        d = good()
        d["entries"][0]["last_heartbeat_at"] = "2026-12-24T23:30:00+08:00"
        d["declared_silent_count"] = 1
        r = check(d)
        self.assertTrue(any("double_threshold" in x for x in r["pending"]))

    def test_silent_count_mismatch_invalid(self):
        d = good()
        d["entries"][0]["last_heartbeat_at"] = "2026-12-24T23:50:00+08:00"
        r = check(d)
        self.assertEqual(r["verdict"], "invalid")
        self.assertIn("declared_silent_count_mismatch", r["errors"])

    def test_heartbeat_slower_than_alarm_invalid(self):
        d = good()
        d["entries"][0]["heartbeat_interval_minutes"] = 15
        r = check(d)
        self.assertEqual(r["verdict"], "invalid")

    def test_long_job_without_heartbeat_pending(self):
        d = good()
        d["entries"][0]["heartbeat_enabled"] = False
        r = check(d)
        self.assertEqual(r["verdict"], "pending")
        self.assertTrue(any("long_job_without_heartbeat" in x
                            for x in r["pending"]))

    def test_empty_heartbeat_pending(self):
        d = good()
        d["entries"][0]["emits_progress"] = False
        r = check(d)
        self.assertTrue(any("without_progress_content" in x
                            for x in r["pending"]))

    def test_silence_without_alert_pending(self):
        d = good()
        d["entries"][0]["alert_on_silence"] = False
        r = check(d)
        self.assertTrue(any("silence_without_alert" in x
                            for x in r["pending"]))

    def test_running_without_last_heartbeat_invalid(self):
        d = good()
        d["entries"][0]["last_heartbeat_at"] = None
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_last_heartbeat_in_future_invalid(self):
        d = good()
        d["entries"][0]["last_heartbeat_at"] = "2026-12-25T00:20:00+08:00"
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_queued_claims_heartbeat_invalid(self):
        d = good()
        d["entries"][0]["status"] = "queued"
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_completed_without_heartbeat_ok(self):
        d = good()
        d["entries"][0]["status"] = "completed"
        d["entries"][0]["last_heartbeat_at"] = None
        self.assertEqual(check(d)["verdict"], "ok")

    def test_duplicate_job_invalid(self):
        d = good()
        d["entries"].append(copy.deepcopy(d["entries"][0]))
        d["declared_entry_count"] = 2
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_bool_interval_invalid(self):
        d = good()
        d["entries"][0]["heartbeat_interval_minutes"] = True
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_coarse_interval_pending(self):
        d = good()
        d["entries"][0]["heartbeat_interval_minutes"] = 20
        d["entries"][0]["silence_threshold_minutes"] = 30
        r = check(d)
        self.assertTrue(any("too_coarse" in x for x in r["pending"]))

    def test_slow_detection_pending(self):
        d = good()
        d["entries"][0]["silence_threshold_minutes"] = 90
        r = check(d)
        self.assertTrue(any("detection_too_slow" in x for x in r["pending"]))

    def test_empty_entries_pending(self):
        d = good()
        d["entries"] = []
        d["declared_entry_count"] = 0
        self.assertEqual(check(d)["verdict"], "pending")

    def test_synthetic_invalid(self):
        d = good()
        d["synthetic"] = True
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_green_claim_invalid(self):
        d = good()
        d["ci_green"] = True
        r = check(d)
        self.assertEqual(r["verdict"], "invalid")
        self.assertFalse(r["ci_green"])

    def test_cancel_claim_invalid(self):
        d = good()
        d["cancel_authorized"] = True
        r = check(d)
        self.assertEqual(r["verdict"], "invalid")
        self.assertFalse(r["cancel_authorized"])

    def test_credential_field_rejected_not_echoed(self):
        d = good()
        d["entries"][0]["heartbeat_token"] = "should-not-appear"
        r = check(d)
        self.assertEqual(r["verdict"], "invalid")
        self.assertNotIn("should-not-appear", str(r))

    def test_price_not_null_invalid(self):
        d = good()
        d["price"] = 15
        self.assertEqual(check(d)["verdict"], "invalid")


if __name__ == "__main__":
    unittest.main()
