#!/usr/bin/env python3
import copy, unittest
from datetime import datetime, timedelta, timezone
import run_check as rc

CST = timezone(timedelta(hours=8))
AS_OF = datetime(2026, 12, 24, 8, 0, tzinfo=CST)
PKG = "brain-2026-12-24.json.gpg"
RECEIPT_KEY = ("backup-sync-run-receipt/"
               "2026-12-24T05-30-00+08-00-" + PKG + ".json")


def attempt(num, outcome, start_min, end_min, source=None,
            receipt_key="auto"):
    base = datetime(2026, 12, 24, 5, 30, tzinfo=CST)
    if source is None:
        source = "scheduler" if num == 1 else "manual_retry"
    if receipt_key == "auto":
        receipt_key = RECEIPT_KEY if outcome in (
            "completed", "skipped_same_sha") else None
    return {"attempt": num,
            "event_id": f"backup-event-2026-12-24-ev{num:02d}",
            "source": source,
            "started_at": (base + timedelta(minutes=start_min)).isoformat(),
            "ended_at": None if end_min is None else
            (base + timedelta(minutes=end_min)).isoformat(),
            "outcome": outcome, "receipt_key": receipt_key}


def good():
    return {"run_version": 1, "kind": "backup-run",
            "run_id": "backup-run-2026-12-24-ab12",
            "package_date": "2026-12-24", "package_name": PKG,
            "synthetic": False, "declared_outcome": "completed",
            "declared_attempts": 1, "declared_duration_seconds": 600,
            "idempotency_key": "backup-run:2026-12-24",
            "attempts": [attempt(1, "completed", 0, 10)]}


def retried():
    r = good()
    r["attempts"] = [attempt(1, "failed", 0, 3),
                     attempt(2, "completed", 30, 40)]
    r["declared_attempts"] = 2
    r["declared_duration_seconds"] = 40 * 60
    return r


class RunCheckTest(unittest.TestCase):
    def run_check(self, run, receipts=None):
        return rc.check(run, receipts=receipts, as_of=AS_OF)

    def test_good_single_completed(self):
        r = self.run_check(good())
        self.assertTrue(r["ok"], r)
        self.assertEqual(r["verdict"], "run_completed")
        self.assertEqual(r["true_number"], "0/4")
        self.assertFalse(r["flips_true_number"])
        self.assertIsNone(r["price"])

    def test_no_run_and_empty(self):
        self.assertEqual(self.run_check(None)["verdict"], "no_run")
        self.assertEqual(self.run_check({})["verdict"],
                         "empty_not_evidence")

    def test_failed_then_retry_completed(self):
        r = self.run_check(retried())
        self.assertTrue(r["ok"], r)
        self.assertEqual(r["attempts"], 2)

    def test_no_attempt_after_final(self):
        r = retried()
        r["attempts"].append(attempt(3, "completed", 60, 70))
        r["declared_attempts"] = 3
        r["declared_duration_seconds"] = 70 * 60
        self.assertFalse(self.run_check(r)["ok"])
        r2 = good()
        r2["attempts"] = [attempt(1, "skipped_same_sha", 0, 5),
                          attempt(2, "completed", 30, 40)]
        r2["declared_attempts"] = 2
        r2["declared_duration_seconds"] = 40 * 60
        self.assertFalse(self.run_check(r2)["ok"])

    def test_attempt_numbering_and_overlap(self):
        r = retried(); r["attempts"][1]["attempt"] = 3
        self.assertFalse(self.run_check(r)["ok"])
        r = retried()
        r["attempts"][1] = attempt(2, "completed", 2, 40)
        self.assertFalse(self.run_check(r)["ok"])  # 与首试重叠

    def test_source_rules(self):
        r = good(); r["attempts"][0]["source"] = "manual_retry"
        self.assertFalse(self.run_check(r)["ok"])
        r = retried(); r["attempts"][1]["source"] = "scheduler"
        self.assertFalse(self.run_check(r)["ok"])
        r = retried(); r["attempts"][1]["source"] = "catch_up"
        self.assertTrue(self.run_check(r)["ok"])

    def test_in_progress_not_finished(self):
        r = good()
        r["attempts"] = [attempt(1, "in_progress", 0, None)]
        r["declared_outcome"] = "in_progress"
        r["declared_duration_seconds"] = None
        out = self.run_check(r)
        self.assertFalse(out["ok"])
        self.assertEqual(out["verdict"], "run_in_progress")
        r["attempts"][0]["ended_at"] = "2026-12-24T05:40:00+08:00"
        self.assertFalse(self.run_check(r)["ok"])  # 编造结束时刻

    def test_receipt_key_rules(self):
        r = good(); r["attempts"][0]["receipt_key"] = None
        self.assertFalse(self.run_check(r)["ok"])
        r = retried()
        r["attempts"][0]["receipt_key"] = RECEIPT_KEY
        self.assertFalse(self.run_check(r)["ok"])  # 失败试冒充成功
        r = good()
        r["attempts"][0]["receipt_key"] = (
            "backup-sync-dryrun-receipt/x-" + PKG + ".json")
        self.assertFalse(self.run_check(r)["ok"])  # 演练键

    def test_receipts_cross_check(self):
        receipts = [{"started_at": "2026-12-24T05:30:00+08:00",
                     "package_name": PKG, "bytes": 123,
                     "sha256": "a" * 64,
                     "remote_key": "NexusPrime/brain-cold/" + PKG,
                     "outcome": "synced_readback_ok"}]
        self.assertTrue(self.run_check(good(), receipts)["ok"])
        self.assertFalse(self.run_check(good(), [])["ok"])
        receipts[0]["package_name"] = "brain-2026-12-23.json.gpg"
        self.assertFalse(self.run_check(good(), receipts)["ok"])

    def test_declared_drift(self):
        for key, val in (("declared_outcome", "failed"),
                         ("declared_attempts", 2),
                         ("declared_duration_seconds", 999),
                         ("idempotency_key", "backup-run:2026-12-23"),
                         ("package_name", "brain-2026-12-23.json.gpg")):
            r = good(); r[key] = val
            self.assertFalse(self.run_check(r)["ok"], key)

    def test_event_id_unique_and_date(self):
        r = retried()
        r["attempts"][1]["event_id"] = r["attempts"][0]["event_id"]
        self.assertFalse(self.run_check(r)["ok"])
        r = good()
        r["attempts"][0]["event_id"] = "backup-event-2026-12-23-ev01"
        self.assertFalse(self.run_check(r)["ok"])

    def test_time_rules(self):
        r = good()
        r["attempts"][0]["started_at"] = "2026-12-24T05:30:00"  # 无时区
        self.assertFalse(self.run_check(r)["ok"])
        r = good()
        r["attempts"][0]["started_at"] = "2026-12-23T05:30:00+08:00"
        r["attempts"][0]["ended_at"] = "2026-12-23T05:40:00+08:00"
        self.assertFalse(self.run_check(r)["ok"])  # 早于包日
        r = retried()
        r["attempts"][1] = attempt(2, "completed", 30, 40)
        r["attempts"][1]["started_at"] = "2027-01-05T05:30:00+08:00"
        r["attempts"][1]["ended_at"] = "2027-01-05T05:40:00+08:00"
        self.assertFalse(self.run_check(r)["ok"])  # 重试间隔过久/未来

    def test_failed_final_is_valid_run(self):
        r = good()
        r["attempts"] = [attempt(1, "failed", 0, 3)]
        r["declared_outcome"] = "failed"
        r["declared_duration_seconds"] = 180
        out = self.run_check(r)
        self.assertTrue(out["ok"], out)
        self.assertEqual(out["verdict"], "run_failed")

    def test_synthetic_credential_forbidden(self):
        r = good(); r["synthetic"] = True
        out = self.run_check(r)
        self.assertFalse(out["ok"])
        self.assertEqual(out["verdict"], "synthetic_not_counted")
        r = good(); r["attempts"][0]["api_key"] = "x"
        out = self.run_check(r)
        self.assertFalse(out["ok"])
        self.assertNotIn('"x"', str(out["issues"]))
        r = good(); r["attempts"][0]["outcome"] = "delete_executed"
        out = self.run_check(r)
        self.assertFalse(out["ok"])
        self.assertTrue(any("保留域" in i for i in out["issues"]))


if __name__ == "__main__":
    unittest.main()
