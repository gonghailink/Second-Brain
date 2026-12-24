#!/usr/bin/env python3
"""dryrun_check 测试：八键/差集自洽/真件污染/键重复/桶互证/合成/CLI。"""
import json, subprocess, sys, tempfile, unittest
from datetime import datetime, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from dryrun_check import check_dryrun, dryrun_key, main

SHA = "a" * 64
SHA2 = "b" * 64
COLD = "NexusPrime/brain-cold/brain-2026-12-24.json.gpg"


def receipt(**kw):
    r = {"started_at": "2026-12-24T06:00:00+08:00",
         "package_name": "brain-2026-12-24.json.gpg",
         "bytes": 123456, "sha256": SHA,
         "planned_remote_key": COLD,
         "remote_existing": False, "diff": "would_sync",
         "outcome": "dryrun_planned"}
    r.update(kw)
    return r


def present(**kw):
    base = {"remote_existing": True, "diff": "already_present",
            "outcome": "dryrun_no_diff"}
    base.update(kw)
    return receipt(**base)


def mismatch(**kw):
    base = {"remote_existing": True, "diff": "sha_mismatch",
            "outcome": "dryrun_planned"}
    base.update(kw)
    return receipt(**base)


def bucket_for(r, cold_obj=None, dryrun_obj=True, real_obj=False):
    objects = []
    if cold_obj is not None:
        objects.append(cold_obj)
    if dryrun_obj:
        objects.append({"key": dryrun_key(r), "bytes": 300})
    if real_obj:
        objects.append({"key": "backup-sync-run-receipt/"
                               + dryrun_key(r).split("/", 1)[1],
                        "bytes": 300})
    return {"bucket": "nexuscloud", "objects": objects}


class DryrunCheckTest(unittest.TestCase):
    def test_good_would_sync_and_key(self):
        r = check_dryrun([receipt()])
        self.assertTrue(r["ok"], r["errors"])
        self.assertEqual(r["diffs"], {"would_sync": 1})
        self.assertEqual(r["keys"], [
            "backup-sync-dryrun-receipt/2026-12-24T06-00-00+08-00-"
            "brain-2026-12-24.json.gpg.json"])
        self.assertFalse(r["counts_as_proof"])
        self.assertFalse(r["flips_true_number"])
        self.assertEqual(r["true"], "0/4")
        self.assertIsNone(r["price"])

    def test_good_present_and_mismatch(self):
        self.assertTrue(check_dryrun([present()])["ok"])
        self.assertTrue(check_dryrun([mismatch()])["ok"])

    def test_empty_no_receipt(self):
        r = check_dryrun([])
        self.assertFalse(r["ok"])
        self.assertIn("无演练回执实物", r["errors"][0])
        self.assertFalse(check_dryrun(None)["ok"])

    def test_extra_missing_no_echo(self):
        r = check_dryrun([receipt(api_key="supersecretvalue")])
        self.assertFalse(r["ok"])
        self.assertTrue(any("api_key" in e for e in r["errors"]))
        self.assertNotIn("supersecretvalue", json.dumps(r))
        bad = receipt()
        del bad["diff"]
        r = check_dryrun([bad])
        self.assertFalse(r["ok"])
        self.assertTrue(any("缺字段" in e for e in r["errors"]))

    def test_real_receipt_contamination_rejected(self):
        for bad in (receipt(remote_key=COLD),
                    receipt(outcome="synced_readback_ok"),
                    receipt(outcome="skipped_same_sha")):
            self.assertFalse(check_dryrun([bad])["ok"], bad)

    def test_diff_outcome_existing_consistency(self):
        cases = [
            receipt(remote_existing=True),
            present(remote_existing=False),
            present(outcome="dryrun_planned"),
            receipt(outcome="dryrun_no_diff"),
            mismatch(outcome="dryrun_no_diff"),
            mismatch(remote_existing=False),
            receipt(diff="unknown"),
            receipt(remote_existing="no"),
        ]
        for c in cases:
            self.assertFalse(check_dryrun([c])["ok"], c)

    def test_shape_gates(self):
        cases = [
            receipt(started_at="2026-12-24 06:00:00"),
            receipt(started_at="2026-12-24T06:00:00"),
            receipt(package_name="brain-2026-02-30.json.gpg",
                    planned_remote_key="NexusPrime/brain-cold/"
                                       "brain-2026-02-30.json.gpg"),
            receipt(bytes=True), receipt(bytes=0),
            receipt(sha256="A" * 64), receipt(sha256="abc"),
            receipt(planned_remote_key="NexusPrime/brain-cold/other.gpg"),
        ]
        for c in cases:
            self.assertFalse(check_dryrun([c])["ok"], c)

    def test_duplicate_key_not_two_runs(self):
        r = check_dryrun([receipt(), receipt()])
        self.assertFalse(r["ok"])
        self.assertTrue(any("重复" in e for e in r["errors"]))

    def test_expected_diff_latest_future(self):
        self.assertTrue(check_dryrun(
            [receipt()], expected_diff="would_sync")["ok"])
        r = check_dryrun([receipt()], expected_diff="already_present")
        self.assertFalse(r["ok"])
        self.assertTrue(any("不符" in e for e in r["errors"]))
        self.assertFalse(check_dryrun(
            [receipt()], expected_diff="bogus")["ok"])
        self.assertFalse(check_dryrun(
            [receipt()],
            expected_latest="brain-2026-12-25.json.gpg")["ok"])
        as_of = datetime(2026, 12, 23, tzinfo=timezone.utc)
        self.assertFalse(check_dryrun([receipt()], as_of=as_of)["ok"])

    def test_bucket_would_sync(self):
        one = receipt()
        self.assertTrue(check_dryrun(
            [one], bucket=bucket_for(one))["ok"])
        cold = {"key": COLD, "bytes": 123456, "sha256": SHA}
        r = check_dryrun([one], bucket=bucket_for(one, cold_obj=cold))
        self.assertFalse(r["ok"])
        r = check_dryrun([one], bucket=bucket_for(one, dryrun_obj=False))
        self.assertFalse(r["ok"])
        self.assertTrue(any("演练回执对象" in e for e in r["errors"]))
        r = check_dryrun([one], bucket=bucket_for(one, real_obj=True))
        self.assertFalse(r["ok"])
        self.assertTrue(any("结构隔离" in e for e in r["errors"]))

    def test_bucket_already_present(self):
        one = present()
        cold = {"key": COLD, "bytes": 123456, "sha256": SHA}
        self.assertTrue(check_dryrun(
            [one], bucket=bucket_for(one, cold_obj=cold))["ok"])
        self.assertFalse(check_dryrun(
            [one], bucket=bucket_for(one))["ok"])
        self.assertFalse(check_dryrun([one], bucket=bucket_for(
            one, cold_obj={"key": COLD, "bytes": 123456}))["ok"])
        self.assertFalse(check_dryrun([one], bucket=bucket_for(
            one, cold_obj={"key": COLD, "bytes": 999,
                           "sha256": SHA}))["ok"])
        self.assertFalse(check_dryrun([one], bucket=bucket_for(
            one, cold_obj={"key": COLD, "bytes": 123456,
                           "sha256": SHA2}))["ok"])

    def test_bucket_sha_mismatch(self):
        one = mismatch()
        cold = {"key": COLD, "bytes": 999, "sha256": SHA2}
        self.assertTrue(check_dryrun(
            [one], bucket=bucket_for(one, cold_obj=cold))["ok"])
        same = {"key": COLD, "bytes": 123456, "sha256": SHA}
        r = check_dryrun([one], bucket=bucket_for(one, cold_obj=same))
        self.assertFalse(r["ok"])
        self.assertTrue(any("不成立" in e for e in r["errors"]))
        self.assertFalse(check_dryrun([one], bucket=bucket_for(
            one, cold_obj={"key": COLD, "bytes": 999}))["ok"])

    def test_synthetic_never_counted(self):
        r = check_dryrun([receipt(synthetic=True)])
        self.assertFalse(r["ok"])
        self.assertTrue(r["synthetic_not_counted"])
        self.assertFalse(check_dryrun([receipt(synthetic="yes")])["ok"])

    def test_cli_exit_codes(self):
        with tempfile.TemporaryDirectory() as d:
            p = Path(d) / "r.json"
            p.write_text(json.dumps([receipt()]), encoding="utf-8")
            self.assertEqual(main([str(p)]), 0)
            self.assertEqual(main([str(p), "--expected-diff",
                                   "would_sync"]), 0)
            self.assertEqual(main([str(p), "--expected-diff",
                                   "already_present"]), 1)
            p.write_text("[]", encoding="utf-8")
            self.assertEqual(main([str(p)]), 1)
            self.assertEqual(main([str(Path(d) / "nope.json")]), 2)
            self.assertEqual(main([]), 1)


if __name__ == "__main__":
    unittest.main()
