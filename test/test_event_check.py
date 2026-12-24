#!/usr/bin/env python3
import copy, unittest
from datetime import datetime, timedelta, timezone
import event_check as ec

CST = timezone(timedelta(hours=8))
AS_OF = datetime(2026, 12, 24, 6, 0, tzinfo=CST)
CHAIN = [("scheduled", "due", "system-scheduler"),
         ("started", "begun", "backup-handler"),
         ("packaged", "sealed", "backup-handler"),
         ("manifest_written", "written", "backup-handler"),
         ("sync_started", "uploading", "gateway"),
         ("sync_readback", "readback_ok", "gateway"),
         ("completed", "done", "backup-handler")]


def good():
    tr = []
    base = datetime(2026, 12, 24, 5, 30, tzinfo=CST)
    for i, (s, d, a) in enumerate(CHAIN):
        tr.append({"state": s, "detail_code": d, "actor": a,
                   "at": (base + timedelta(minutes=i)).isoformat()})
    return {"event_version": 1, "kind": "backup-run-event",
            "event_id": "backup-event-2026-12-24-ab12",
            "package_date": "2026-12-24", "source": "scheduler",
            "attempt": 1, "retry_of": None, "synthetic": False,
            "declared_terminal": "completed",
            "declared_duration_seconds": 360,
            "idempotency_key": "backup:2026-12-24:attempt1",
            "transitions": tr}


class EventCheckTest(unittest.TestCase):
    def run_check(self, ev):
        return ec.check(ev, as_of=AS_OF)

    def test_good_completed(self):
        r = self.run_check(good())
        self.assertTrue(r["ok"], r)
        self.assertEqual(r["verdict"], "event_completed")
        self.assertEqual(r["true_number"], "0/4")
        self.assertFalse(r["flips_true_number"])

    def test_no_event_and_empty(self):
        self.assertEqual(self.run_check(None)["verdict"], "no_event")
        self.assertEqual(self.run_check({})["verdict"],
                         "empty_not_evidence")

    def test_skip_step_rejected(self):
        ev = good(); del ev["transitions"][2]
        self.assertFalse(self.run_check(ev)["ok"])

    def test_after_terminal_rejected(self):
        ev = good()
        ev["transitions"].append(
            {"state": "failed", "detail_code": "error",
             "actor": "backup-handler",
             "at": "2026-12-24T05:40:00+08:00"})
        self.assertFalse(self.run_check(ev)["ok"])

    def test_not_terminal(self):
        ev = good(); ev["transitions"] = ev["transitions"][:3]
        ev["declared_terminal"] = None
        ev["declared_duration_seconds"] = 120
        r = self.run_check(ev)
        self.assertFalse(r["ok"])
        self.assertEqual(r["verdict"], "not_terminal")

    def test_failed_terminal_ok(self):
        ev = good(); ev["transitions"] = ev["transitions"][:2] + [
            {"state": "failed", "detail_code": "unavailable",
             "actor": "backup-handler",
             "at": "2026-12-24T05:32:00+08:00"}]
        ev["declared_terminal"] = "failed"
        ev["declared_duration_seconds"] = 120
        r = self.run_check(ev)
        self.assertTrue(r["ok"], r)
        self.assertEqual(r["verdict"], "event_failed")

    def test_skipped_same_sha_only_from_packaged(self):
        ev = good(); ev["transitions"] = ev["transitions"][:3] + [
            {"state": "skipped_same_sha", "detail_code": "same_sha",
             "actor": "backup-handler",
             "at": "2026-12-24T05:33:00+08:00"}]
        ev["declared_terminal"] = "skipped_same_sha"
        ev["declared_duration_seconds"] = 180
        self.assertTrue(self.run_check(ev)["ok"])
        ev2 = good(); ev2["transitions"] = ev2["transitions"][:2] + [
            {"state": "skipped_same_sha", "detail_code": "same_sha",
             "actor": "backup-handler",
             "at": "2026-12-24T05:32:00+08:00"}]
        ev2["declared_terminal"] = "skipped_same_sha"
        ev2["declared_duration_seconds"] = 120
        self.assertFalse(self.run_check(ev2)["ok"])

    def test_retry_rules(self):
        ev = good(); ev["attempt"] = 2
        ev["idempotency_key"] = "backup:2026-12-24:attempt2"
        self.assertFalse(self.run_check(ev)["ok"])  # 无 retry_of
        ev["source"] = "manual_retry"
        ev["retry_of"] = "backup-event-2026-12-24-zz99"
        self.assertTrue(self.run_check(ev)["ok"])
        ev["retry_of"] = ev["event_id"]
        self.assertFalse(self.run_check(ev)["ok"])

    def test_idempotency_and_duration_drift(self):
        ev = good(); ev["idempotency_key"] = "backup:2026-12-24:attempt9"
        self.assertFalse(self.run_check(ev)["ok"])
        ev = good(); ev["declared_duration_seconds"] = 999
        self.assertFalse(self.run_check(ev)["ok"])

    def test_time_regress_and_naive(self):
        ev = good()
        ev["transitions"][3]["at"] = "2026-12-24T05:31:00+08:00"
        self.assertFalse(self.run_check(ev)["ok"])
        ev = good(); ev["transitions"][0]["at"] = "2026-12-24T05:30:00"
        self.assertFalse(self.run_check(ev)["ok"])

    def test_delete_action_forbidden(self):
        ev = good(); ev["transitions"][2]["state"] = "delete_executed"
        r = self.run_check(ev)
        self.assertFalse(r["ok"])
        self.assertTrue(any("保留域" in i for i in r["issues"]))

    def test_synthetic_and_credential(self):
        ev = good(); ev["synthetic"] = True
        r = self.run_check(ev)
        self.assertFalse(r["ok"])
        ev = good(); ev["transitions"][0]["api_key"] = "x"
        r = self.run_check(ev)
        self.assertFalse(r["ok"])
        self.assertNotIn('"x"', str(r["issues"]))

    def test_package_date_mismatch(self):
        ev = good(); ev["package_date"] = "2026-12-23"
        ev["idempotency_key"] = "backup:2026-12-23:attempt1"
        self.assertFalse(self.run_check(ev)["ok"])


if __name__ == "__main__":
    unittest.main()
