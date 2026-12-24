#!/usr/bin/env python3
import copy, unittest
from datetime import datetime, timedelta, timezone
import attempt_check as ac

CST = timezone(timedelta(hours=8))
AS_OF = datetime(2026, 12, 24, 8, 0, tzinfo=CST)
PKG = "brain-2026-12-24.json.gpg"
SHA = "a" * 64
RECEIPT_KEY = ("backup-sync-run-receipt/"
               "2026-12-24T05-30-00+08-00-" + PKG + ".json")


def good():
    return {"attempt_version": 1, "kind": "backup-attempt",
            "attempt_id": "backup-attempt-2026-12-24-at01",
            "run_id": "backup-run-2026-12-24-ab12",
            "package_date": "2026-12-24", "package_name": PKG,
            "attempt": 1, "source": "scheduler", "retry_of": None,
            "synthetic": False,
            "started_at": "2026-12-24T05:30:00+08:00",
            "ended_at": "2026-12-24T05:40:00+08:00",
            "outcome": "completed", "phase_reached": "sync_readback",
            "bytes": 12345, "sha256": SHA,
            "remote_key": "NexusPrime/brain-cold/" + PKG,
            "receipt_key": RECEIPT_KEY, "error_code": None,
            "retryable": False, "next_retry_at": None,
            "declared_duration_seconds": 600,
            "idempotency_key": "backup-attempt:2026-12-24:1",
            "plaintext_present": False, "source_retained": True}


def failed(num=1, error="unavailable", phase="sync_started",
           start="2026-12-24T05:30:00+08:00",
           end="2026-12-24T05:33:00+08:00", next_retry="auto"):
    a = good()
    a.update({"attempt_id": f"backup-attempt-2026-12-24-at{num:02d}",
              "attempt": num,
              "source": "scheduler" if num == 1 else "manual_retry",
              "retry_of": None if num == 1 else
              f"backup-attempt-2026-12-24-at{num - 1:02d}",
              "started_at": start, "ended_at": end,
              "outcome": "failed", "phase_reached": phase,
              "receipt_key": None, "error_code": error,
              "retryable": error in ac.RETRYABLE_ERRORS,
              "declared_duration_seconds": 180,
              "idempotency_key": f"backup-attempt:2026-12-24:{num}"})
    if phase == "started":
        a["bytes"] = a["sha256"] = a["remote_key"] = None
    elif phase in ("packaged", "manifest_written"):
        a["remote_key"] = None
    if next_retry == "auto":
        if a["retryable"] and num < ac.MAX_ATTEMPTS:
            ended = datetime.fromisoformat(end)
            a["next_retry_at"] = (ended + timedelta(
                minutes=ac.backoff_minutes(num))).isoformat()
        else:
            a["next_retry_at"] = None
    else:
        a["next_retry_at"] = next_retry
    return a


def receipt():
    return {"started_at": "2026-12-24T05:30:00+08:00",
            "package_name": PKG, "bytes": 12345, "sha256": SHA,
            "remote_key": "NexusPrime/brain-cold/" + PKG,
            "outcome": "synced_readback_ok"}


class AttemptCheckTest(unittest.TestCase):
    def run_check(self, att, previous=None, receipt=None):
        return ac.check(att, previous=previous, receipt=receipt,
                        as_of=AS_OF)

    def test_good_completed(self):
        r = self.run_check(good())
        self.assertTrue(r["ok"], r)
        self.assertEqual(r["verdict"], "attempt_completed")
        self.assertEqual(r["true_number"], "0/4")
        self.assertFalse(r["flips_true_number"])
        self.assertIsNone(r["price"])
        self.assertFalse(r["retryable"])

    def test_no_attempt_and_empty(self):
        self.assertEqual(self.run_check(None)["verdict"], "no_attempt")
        self.assertEqual(self.run_check({})["verdict"],
                         "empty_not_evidence")

    def test_skipped_same_sha(self):
        a = good()
        a.update({"outcome": "skipped_same_sha",
                  "phase_reached": "packaged"})
        self.assertTrue(self.run_check(a)["ok"])
        a["phase_reached"] = "sync_started"
        self.assertFalse(self.run_check(a)["ok"])  # 跳过不进同步
        a = good(); a["phase_reached"] = "sync_started"
        self.assertFalse(self.run_check(a)["ok"])  # 未回读冒充完成

    def test_phase_evidence_alignment(self):
        a = failed(phase="started")
        self.assertTrue(self.run_check(a)["ok"], self.run_check(a))
        a["sha256"] = SHA
        self.assertFalse(self.run_check(a)["ok"])  # 未打包编造证据
        a = good(); a["bytes"] = None
        self.assertFalse(self.run_check(a)["ok"])  # 已打包缺证据
        a = failed(phase="packaged")
        self.assertTrue(self.run_check(a)["ok"])
        a["remote_key"] = "NexusPrime/brain-cold/" + PKG
        self.assertFalse(self.run_check(a)["ok"])  # 未同步冒充触远端
        a = good(); a["remote_key"] = "NexusPrime/brain-cold/other.gpg"
        self.assertFalse(self.run_check(a)["ok"])  # 串包

    def test_failed_retryable_and_backoff(self):
        r = self.run_check(failed())
        self.assertTrue(r["ok"], r)
        self.assertEqual(r["verdict"], "attempt_failed")
        self.assertTrue(r["retryable"])
        a = failed(next_retry="2026-12-24T05:35:00+08:00")
        self.assertFalse(self.run_check(a)["ok"])  # 退避 5min 未满
        a = failed(next_retry=None)
        self.assertFalse(self.run_check(a)["ok"])  # 可重试不排期
        a = failed(next_retry="2027-01-05T05:33:00+08:00")
        self.assertFalse(self.run_check(a)["ok"])  # 隔太久
        self.assertEqual([ac.backoff_minutes(n) for n in (1, 2, 3, 4, 9)],
                         [5, 15, 60, 360, 360])

    def test_nonretryable_and_max_attempts(self):
        a = failed(error="mismatch")
        self.assertTrue(self.run_check(a)["ok"])
        self.assertFalse(self.run_check(a)["retryable"])
        a["retryable"] = True
        self.assertFalse(self.run_check(a)["ok"])  # 与错误类不对平
        a = failed(num=ac.MAX_ATTEMPTS)
        self.assertTrue(self.run_check(a)["ok"], self.run_check(a))
        self.assertFalse(self.run_check(a)["retryable"])  # 达上限
        a["next_retry_at"] = "2026-12-24T12:00:00+08:00"
        self.assertFalse(self.run_check(a)["ok"])  # 上限后还排重试
        a = good(); a["attempt"] = ac.MAX_ATTEMPTS + 1
        self.assertFalse(self.run_check(a)["ok"])

    def test_source_and_retry_of(self):
        a = good(); a["source"] = "manual_retry"
        self.assertFalse(self.run_check(a)["ok"])  # 首试冒充重试
        a = good(); a["retry_of"] = "backup-attempt-2026-12-24-at00"
        self.assertFalse(self.run_check(a)["ok"])
        a = failed(num=2, start="2026-12-24T05:40:00+08:00",
                   end="2026-12-24T05:43:00+08:00")
        self.assertTrue(self.run_check(a)["ok"], self.run_check(a))
        a["source"] = "scheduler"
        self.assertFalse(self.run_check(a)["ok"])  # 重试冒充首试
        a = failed(num=2, start="2026-12-24T05:40:00+08:00",
                   end="2026-12-24T05:43:00+08:00")
        a["retry_of"] = a["attempt_id"]
        self.assertFalse(self.run_check(a)["ok"])  # 指向自己

    def test_previous_cross_check(self):
        prev = failed()  # 05:33 失败，next_retry 05:38
        cur = good()
        cur.update({"attempt_id": "backup-attempt-2026-12-24-at02",
                    "attempt": 2, "source": "manual_retry",
                    "retry_of": prev["attempt_id"],
                    "started_at": "2026-12-24T05:40:00+08:00",
                    "ended_at": "2026-12-24T05:50:00+08:00",
                    "idempotency_key": "backup-attempt:2026-12-24:2"})
        self.assertTrue(self.run_check(cur, previous=prev)["ok"],
                        self.run_check(cur, previous=prev))
        early = copy.deepcopy(cur)
        early["started_at"] = "2026-12-24T05:36:00+08:00"
        early["ended_at"] = "2026-12-24T05:46:00+08:00"
        self.assertFalse(self.run_check(early, previous=prev)["ok"])
        drift = copy.deepcopy(cur); drift["sha256"] = "b" * 64
        self.assertFalse(self.run_check(drift, previous=prev)["ok"])
        done_prev = good()
        self.assertFalse(self.run_check(cur, previous=done_prev)["ok"])

    def test_receipt_cross_check(self):
        self.assertTrue(self.run_check(good(), receipt=receipt())["ok"])
        r = receipt(); r["sha256"] = "b" * 64
        self.assertFalse(self.run_check(good(), receipt=r)["ok"])
        r = receipt(); r["outcome"] = "skipped_same_sha"
        self.assertFalse(self.run_check(good(), receipt=r)["ok"])
        r = receipt(); r["started_at"] = "2026-12-24T05:31:00+08:00"
        self.assertFalse(self.run_check(good(), receipt=r)["ok"])
        self.assertFalse(self.run_check(failed(), receipt=receipt())["ok"])

    def test_receipt_key_rules(self):
        a = good(); a["receipt_key"] = None
        self.assertFalse(self.run_check(a)["ok"])
        a = failed(); a["receipt_key"] = RECEIPT_KEY
        self.assertFalse(self.run_check(a)["ok"])  # 失败冒充成功
        a = good()
        a["receipt_key"] = ("backup-sync-dryrun-receipt/x-" + PKG
                            + ".json")
        self.assertFalse(self.run_check(a)["ok"])  # 演练键

    def test_in_progress_not_finished(self):
        a = good()
        a.update({"outcome": "in_progress",
                  "phase_reached": "sync_started", "ended_at": None,
                  "receipt_key": None,
                  "declared_duration_seconds": None})
        out = self.run_check(a)
        self.assertFalse(out["ok"])
        self.assertEqual(out["verdict"], "attempt_in_progress")
        a["ended_at"] = "2026-12-24T05:40:00+08:00"
        self.assertFalse(self.run_check(a)["ok"])  # 编造结束时刻

    def test_declared_and_id_drift(self):
        for key, val in (("declared_duration_seconds", 999),
                         ("idempotency_key", "backup-attempt:2026-12-24:2"),
                         ("package_name", "brain-2026-12-23.json.gpg"),
                         ("attempt_id", "backup-attempt-2026-12-23-at01"),
                         ("run_id", "backup-run-2026-12-23-ab12"),
                         ("plaintext_present", True),
                         ("source_retained", False)):
            a = good(); a[key] = val
            self.assertFalse(self.run_check(a)["ok"], key)

    def test_time_rules(self):
        a = good(); a["started_at"] = "2026-12-24T05:30:00"  # 无时区
        self.assertFalse(self.run_check(a)["ok"])
        a = good()
        a["started_at"] = "2026-12-23T05:30:00+08:00"
        a["ended_at"] = "2026-12-23T05:40:00+08:00"
        self.assertFalse(self.run_check(a)["ok"])  # 早于包日
        a = good(); a["ended_at"] = "2026-12-24T05:20:00+08:00"
        self.assertFalse(self.run_check(a)["ok"])  # 倒序

    def test_synthetic_credential_forbidden(self):
        a = good(); a["synthetic"] = True
        out = self.run_check(a)
        self.assertFalse(out["ok"])
        self.assertEqual(out["verdict"], "synthetic_not_counted")
        a = good(); a["api_key"] = "x"
        out = self.run_check(a)
        self.assertFalse(out["ok"])
        self.assertNotIn('"x"', str(out["issues"]))
        a = good(); a["outcome"] = "delete_executed"
        out = self.run_check(a)
        self.assertFalse(out["ok"])
        self.assertTrue(any("保留域" in i for i in out["issues"]))


if __name__ == "__main__":
    unittest.main()
