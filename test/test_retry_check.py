#!/usr/bin/env python3
import copy, unittest
from datetime import datetime, timedelta, timezone
import retry_check as rc
import attempt_check as ac

CST = timezone(timedelta(hours=8))
AS_OF = datetime(2026, 12, 24, 8, 0, tzinfo=CST)
PKG = "brain-2026-12-24.json.gpg"
ENDED = "2026-12-24T05:33:00+08:00"


def good():
    # failed_attempt=1 unavailable: backoff 5min, earliest 05:38
    return {"retry_version": 1, "kind": "backup-retry-decision",
            "decision_id": "backup-retry-2026-12-24-rt01",
            "run_id": "backup-run-2026-12-24-ab12",
            "package_date": "2026-12-24", "package_name": PKG,
            "synthetic": False, "failed_attempt": 1, "next_attempt": 2,
            "error_code": "unavailable", "retryable": True,
            "decision": "schedule_retry",
            "decided_at": "2026-12-24T05:34:00+08:00",
            "decided_by": "liudi-seat", "failed_ended_at": ENDED,
            "earliest_retry_at": "2026-12-24T05:38:00+08:00",
            "deadline_at": "2026-12-31T05:33:00+08:00",
            "scheduled_for": "2026-12-24T05:39:00+08:00",
            "backoff_minutes": 5, "jitter_seconds": 60,
            "escalate_to": None,
            "reason": "冷仓暂时不可用，退避后重试",
            "idempotency_key": "backup-retry:2026-12-24:attempt2"}


def failed_attempt():
    return {"attempt_version": 1, "kind": "backup-attempt",
            "attempt_id": "backup-attempt-2026-12-24-at01",
            "run_id": "backup-run-2026-12-24-ab12",
            "package_date": "2026-12-24", "package_name": PKG,
            "attempt": 1, "source": "scheduler", "retry_of": None,
            "synthetic": False,
            "started_at": "2026-12-24T05:30:00+08:00",
            "ended_at": ENDED, "outcome": "failed",
            "phase_reached": "sync_started", "bytes": 12345,
            "sha256": "a" * 64,
            "remote_key": "NexusPrime/brain-cold/" + PKG,
            "receipt_key": None, "error_code": "unavailable",
            "retryable": True,
            "next_retry_at": "2026-12-24T05:38:00+08:00",
            "declared_duration_seconds": 180,
            "idempotency_key": "backup-attempt:2026-12-24:1",
            "plaintext_present": False, "source_retained": True}


class RetryCheckTest(unittest.TestCase):
    def run_check(self, rec, attempt=None):
        return rc.check(rec, attempt=attempt, as_of=AS_OF)

    def test_good_schedule(self):
        r = self.run_check(good())
        self.assertTrue(r["ok"], r)
        self.assertEqual(r["verdict"], "retry_schedule_retry")
        self.assertEqual(r["true_number"], "0/4")
        self.assertFalse(r["flips_true_number"])
        self.assertFalse(r["retried"])
        self.assertIsNone(r["price"])

    def test_no_record(self):
        self.assertEqual(self.run_check(None)["verdict"], "no_retry_record")
        self.assertEqual(self.run_check({})["verdict"], "no_retry_record")

    def test_synthetic_not_counted(self):
        rec = good(); rec["synthetic"] = True
        r = self.run_check(rec)
        self.assertFalse(r["ok"])
        self.assertEqual(r["verdict"], "synthetic_not_counted")

    def test_non_retryable_cannot_schedule(self):
        rec = good()
        rec.update(error_code="error", retryable=False)
        self.assertFalse(self.run_check(rec)["ok"])

    def test_retryable_flag_mismatch(self):
        rec = good(); rec["retryable"] = False
        self.assertFalse(self.run_check(rec)["ok"])

    def test_mismatch_must_escalate(self):
        rec = good()
        rec.update(error_code="mismatch", retryable=False)
        self.assertFalse(self.run_check(rec)["ok"])  # schedule 拒
        rec.update(decision="give_up", scheduled_for=None,
                   jitter_seconds=0)
        self.assertFalse(self.run_check(rec)["ok"])  # 悄悄放弃拒
        rec.update(decision="escalate", escalate_to="user-helmsman")
        r = self.run_check(rec)
        self.assertTrue(r["ok"], r)
        self.assertEqual(r["verdict"], "retry_escalate")

    def test_backoff_ladder_drift(self):
        rec = good(); rec["backoff_minutes"] = 1
        rec["earliest_retry_at"] = "2026-12-24T05:34:00+08:00"
        self.assertFalse(self.run_check(rec)["ok"])

    def test_schedule_before_earliest_and_jitter(self):
        rec = good()
        rec.update(scheduled_for="2026-12-24T05:37:00+08:00",
                   jitter_seconds=0)
        self.assertFalse(self.run_check(rec)["ok"])
        rec = good(); rec["jitter_seconds"] = 30
        self.assertFalse(self.run_check(rec)["ok"])

    def test_schedule_after_deadline(self):
        rec = good()
        rec.update(scheduled_for="2026-12-31T05:34:00+08:00",
                   jitter_seconds=3600)
        self.assertFalse(self.run_check(rec)["ok"])

    def test_max_attempts_no_schedule(self):
        rec = good()
        rec.update(failed_attempt=10, next_attempt=11,
                   backoff_minutes=ac.backoff_minutes(10),
                   earliest_retry_at="2026-12-24T11:33:00+08:00",
                   scheduled_for="2026-12-24T11:33:00+08:00",
                   jitter_seconds=0,
                   idempotency_key="backup-retry:2026-12-24:attempt11")
        self.assertFalse(self.run_check(rec)["ok"])

    def test_early_give_up_needs_chair(self):
        rec = good()
        rec.update(decision="give_up", scheduled_for=None,
                   jitter_seconds=0)
        self.assertFalse(self.run_check(rec)["ok"])  # liudi 提前放弃拒
        rec["decided_by"] = "deeprhys-chair"
        self.assertTrue(self.run_check(rec)["ok"])

    def test_escalate_to_self_and_missing(self):
        rec = good()
        rec.update(decision="escalate", scheduled_for=None,
                   jitter_seconds=0, escalate_to=None)
        self.assertFalse(self.run_check(rec)["ok"])
        rec.update(decided_by="deeprhys-chair",
                   escalate_to="deeprhys-chair")
        self.assertFalse(self.run_check(rec)["ok"])

    def test_idempotency_and_reason_and_credential(self):
        rec = good(); rec["idempotency_key"] = "backup-retry:x"
        self.assertFalse(self.run_check(rec)["ok"])
        rec = good(); rec["reason"] = "todo"
        self.assertFalse(self.run_check(rec)["ok"])
        rec = good(); rec["api_token"] = "should-not-echo"
        r = self.run_check(rec)
        self.assertFalse(r["ok"])
        self.assertNotIn("should-not-echo", str(r))

    def test_attempt_cross_check(self):
        r = self.run_check(good(), attempt=failed_attempt())
        self.assertTrue(r["ok"], r)
        bad = failed_attempt(); bad["error_code"] = "timeout"
        self.assertFalse(self.run_check(good(), attempt=bad)["ok"])
        bad = failed_attempt(); bad["outcome"] = "completed"
        self.assertFalse(self.run_check(good(), attempt=bad)["ok"])


if __name__ == "__main__":
    unittest.main()
