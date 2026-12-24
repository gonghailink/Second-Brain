#!/usr/bin/env python3
"""receipt_check 测试：真回执六键/演练污染/键重复/轮数/桶互证/合成/CLI。"""
import json, subprocess, sys, tempfile, unittest
from datetime import datetime, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from receipt_check import check_receipts, receipt_key, main

SHA = "a" * 64
SHA2 = "b" * 64


def receipt(**kw):
    r = {"started_at": "2026-12-24T05:30:00+08:00",
         "package_name": "brain-2026-12-24.json.gpg",
         "bytes": 123456, "sha256": SHA,
         "remote_key": "NexusPrime/brain-cold/brain-2026-12-24.json.gpg",
         "outcome": "synced_readback_ok"}
    r.update(kw)
    return r


def bucket_for(*receipts, sha=True):
    objects = []
    for r in receipts:
        obj = {"key": r["remote_key"], "bytes": r["bytes"]}
        if sha:
            obj["sha256"] = r["sha256"]
        objects.append(obj)
        objects.append({"key": receipt_key(r), "bytes": 300})
    return {"bucket": "nexuscloud", "objects": objects}


class ReceiptCheckTest(unittest.TestCase):
    def test_good_single_and_key(self):
        r = check_receipts([receipt()])
        self.assertTrue(r["ok"], r["errors"])
        self.assertEqual(r["runs"], 1)
        self.assertEqual(r["keys"], [
            "backup-sync-run-receipt/2026-12-24T05-30-00+08-00-"
            "brain-2026-12-24.json.gpg.json"])
        self.assertFalse(r["flips_true_number"])
        self.assertEqual(r["true"], "0/4")
        self.assertIsNone(r["price"])

    def test_empty_no_receipt(self):
        r = check_receipts([])
        self.assertFalse(r["ok"])
        self.assertIn("无真回执实物", r["errors"][0])

    def test_extra_and_missing_fields_no_echo(self):
        r = check_receipts([receipt(api_key="supersecretvalue")])
        self.assertFalse(r["ok"])
        self.assertTrue(any("api_key" in e for e in r["errors"]))
        self.assertNotIn("supersecretvalue", json.dumps(r))
        bad = receipt()
        del bad["sha256"]
        r = check_receipts([bad])
        self.assertFalse(r["ok"])
        self.assertTrue(any("缺字段" in e for e in r["errors"]))

    def test_dryrun_contamination_rejected(self):
        r = check_receipts([receipt(outcome="dryrun_planned")])
        self.assertFalse(r["ok"])
        r = check_receipts([receipt(planned_remote_key="x")])
        self.assertFalse(r["ok"])
        self.assertTrue(any("演练" in e for e in r["errors"]))

    def test_failure_outcome_not_proof(self):
        for outcome in ("backup_sync_failed",
                        "remote_sha_mismatch_no_overwrite",
                        "readback_sha_mismatch"):
            self.assertFalse(check_receipts([receipt(outcome=outcome)])["ok"],
                             outcome)
        self.assertTrue(check_receipts(
            [receipt(outcome="skipped_same_sha")])["ok"])

    def test_shape_gates(self):
        cases = [
            receipt(started_at="2026-12-24 05:30:00"),
            receipt(started_at="2026-12-24T05:30:00"),
            receipt(package_name="brain-2026-02-30.json.gpg",
                    remote_key="NexusPrime/brain-cold/"
                               "brain-2026-02-30.json.gpg"),
            receipt(bytes=True), receipt(bytes=0),
            receipt(sha256="A" * 64), receipt(sha256="abc"),
            receipt(remote_key="NexusPrime/brain-cold/other.json.gpg"),
        ]
        for c in cases:
            self.assertFalse(check_receipts([c])["ok"], c)

    def test_duplicate_key_not_two_runs(self):
        r = check_receipts([receipt(), receipt()], require_runs=2)
        self.assertFalse(r["ok"])
        self.assertTrue(any("重复" in e for e in r["errors"]))

    def test_require_two_runs_distinct_days(self):
        day2 = receipt(started_at="2026-12-25T05:30:00+08:00",
                       package_name="brain-2026-12-25.json.gpg",
                       sha256=SHA2,
                       remote_key="NexusPrime/brain-cold/"
                                  "brain-2026-12-25.json.gpg",
                       outcome="skipped_same_sha")
        r = check_receipts([receipt(), day2], require_runs=2)
        self.assertTrue(r["ok"], r["errors"])
        self.assertEqual((r["runs"], r["distinct_days"]), (2, 2))
        self.assertEqual(r["latest_package"], "brain-2026-12-25.json.gpg")
        r = check_receipts([receipt()], require_runs=2)
        self.assertFalse(r["ok"])

    def test_bucket_cross_check(self):
        one = receipt()
        r = check_receipts([one], bucket=bucket_for(one))
        self.assertTrue(r["ok"], r["errors"])
        r = check_receipts([one], bucket={"objects": []})
        self.assertFalse(r["ok"])
        r = check_receipts([one], bucket=bucket_for(one, sha=False))
        self.assertFalse(r["ok"])
        self.assertTrue(any("缺 sha256" in e for e in r["errors"]))
        bad = bucket_for(one)
        bad["objects"][0]["sha256"] = SHA2
        self.assertFalse(check_receipts([one], bucket=bad)["ok"])
        bad = bucket_for(one)
        bad["objects"] = bad["objects"][:1]
        r = check_receipts([one], bucket=bad)
        self.assertFalse(r["ok"])
        self.assertTrue(any("回执对象" in e for e in r["errors"]))

    def test_expected_latest_and_future(self):
        r = check_receipts([receipt()],
                           expected_latest="brain-2026-12-25.json.gpg")
        self.assertFalse(r["ok"])
        as_of = datetime(2026, 12, 23, tzinfo=timezone.utc)
        self.assertFalse(check_receipts([receipt()], as_of=as_of)["ok"])

    def test_synthetic_never_counted(self):
        r = check_receipts([receipt(synthetic=True)])
        self.assertFalse(r["ok"])
        self.assertTrue(r["synthetic_not_counted"])

    def test_cli_exit_codes(self):
        with tempfile.TemporaryDirectory() as d:
            p = Path(d) / "r.json"
            p.write_text(json.dumps([receipt()]), encoding="utf-8")
            self.assertEqual(main([str(p)]), 0)
            p.write_text("[]", encoding="utf-8")
            self.assertEqual(main([str(p)]), 1)
            self.assertEqual(main([str(Path(d) / "nope.json")]), 2)
            self.assertEqual(main([]), 1)


if __name__ == "__main__":
    unittest.main()
