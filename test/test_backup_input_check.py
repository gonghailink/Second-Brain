#!/usr/bin/env python3
import copy, hashlib, unittest
from datetime import datetime, timedelta, timezone

import backup_input_check as bic

CST = timezone(timedelta(hours=8))
NOW = datetime(2026, 12, 24, 21, 0, tzinfo=CST)


def sha(s):
    return hashlib.sha256(s.encode()).hexdigest()


def make():
    cats = list(bic.CATEGORIES)
    inputs = []
    for i, c in enumerate(cats):
        inputs.append({
            "input_id": f"backup-input-{c.replace('_', '-')}",
            "category": c, "format": "json_dump",
            "content_sha256": sha(c), "bytes": 1000 + i,
            "captured_at": "2026-12-24T20:30:00+08:00",
            "read_only": True, "consistency": "snapshot_isolated",
            "source_ref": f"db:{c.replace('_', '-')}"})
    rec = {"input_version": 1, "kind": bic.INPUT_KIND,
           "run_id": "backup-run-2026-12-24-abcd",
           "started_at": "2026-12-24T20:40:00+08:00",
           "runner": "scheduled-job", "inputs": inputs,
           "declared_input_count": len(inputs),
           "declared_total_bytes": sum(x["bytes"] for x in inputs),
           "declared_categories_covered": sorted(cats),
           "synthetic": False}
    rec["input_hash"] = bic.input_hash(rec)
    return rec


def rehash(rec):
    rec["input_hash"] = bic.input_hash(rec)
    return rec


class TestBackupInputCheck(unittest.TestCase):
    def test_complete_ok_no_flip(self):
        out = bic.check(make(), as_of=NOW)
        self.assertTrue(out["ok"], out)
        self.assertEqual(out["verdict"], "inputs_complete")
        self.assertFalse(out["flips_true_number"])
        self.assertEqual(out["true_number"], "0/4")
        self.assertIsNone(out["price"])

    def test_empty_no_inputs(self):
        self.assertEqual(bic.check(None, as_of=NOW)["verdict"], "no_inputs")
        self.assertEqual(bic.check({}, as_of=NOW)["verdict"], "no_inputs")

    def test_synthetic_never_counts(self):
        rec = make(); rec["synthetic"] = True; rehash(rec)
        out = bic.check(rec, as_of=NOW)
        self.assertFalse(out["ok"]); self.assertEqual(out["verdict"], "synthetic")

    def test_missing_category_incomplete(self):
        rec = make(); rec["inputs"] = rec["inputs"][:-1]
        rec["declared_input_count"] = len(rec["inputs"])
        rec["declared_total_bytes"] = sum(x["bytes"] for x in rec["inputs"])
        rec["declared_categories_covered"] = sorted(
            {x["category"] for x in rec["inputs"]})
        rehash(rec)
        out = bic.check(rec, as_of=NOW)
        self.assertEqual(out["verdict"], "incomplete_coverage")
        self.assertEqual(out["missing_categories"], ["ledger"])

    def test_write_mode_rejected(self):
        rec = make(); rec["inputs"][0]["read_only"] = False; rehash(rec)
        self.assertFalse(bic.check(rec, as_of=NOW)["ok"])

    def test_no_consistency_rejected(self):
        rec = make(); rec["inputs"][0]["consistency"] = "none"; rehash(rec)
        self.assertFalse(bic.check(rec, as_of=NOW)["ok"])

    def test_sha_reuse_rejected(self):
        rec = make()
        rec["inputs"][1]["content_sha256"] = rec["inputs"][0]["content_sha256"]
        rehash(rec)
        self.assertFalse(bic.check(rec, as_of=NOW)["ok"])

    def test_duplicate_id_rejected(self):
        rec = make()
        rec["inputs"][1]["input_id"] = rec["inputs"][0]["input_id"]; rehash(rec)
        self.assertFalse(bic.check(rec, as_of=NOW)["ok"])

    def test_captured_after_start_rejected(self):
        rec = make()
        rec["inputs"][0]["captured_at"] = "2026-12-24T20:50:00+08:00"; rehash(rec)
        self.assertFalse(bic.check(rec, as_of=NOW)["ok"])

    def test_stale_input(self):
        rec = make()
        for x in rec["inputs"]:
            x["captured_at"] = "2026-12-20T20:30:00+08:00"
        rec["started_at"] = "2026-12-20T20:40:00+08:00"
        rec["run_id"] = "backup-run-2026-12-20-abcd"; rehash(rec)
        self.assertEqual(bic.check(rec, as_of=NOW)["verdict"], "stale_input")

    def test_declared_drift_rejected(self):
        rec = make(); rec["declared_total_bytes"] += 1; rehash(rec)
        self.assertFalse(bic.check(rec, as_of=NOW)["ok"])

    def test_hash_tamper_rejected(self):
        rec = make(); rec["inputs"][0]["bytes"] += 1
        rec["declared_total_bytes"] += 1  # 不重算 hash
        self.assertFalse(bic.check(rec, as_of=NOW)["ok"])

    def test_credential_field_rejected_no_echo(self):
        rec = make(); rec["inputs"][0]["api_key"] = "SECRETVALUE"; rehash(rec)
        out = bic.check(rec, as_of=NOW)
        self.assertFalse(out["ok"])
        self.assertNotIn("SECRETVALUE", str(out))

    def test_source_ref_with_credential_rejected(self):
        rec = make()
        rec["inputs"][0]["source_ref"] = "https://user:pw@example.com/x"
        rehash(rec)
        self.assertFalse(bic.check(rec, as_of=NOW)["ok"])

    def test_run_id_date_mismatch(self):
        rec = make(); rec["run_id"] = "backup-run-2026-12-23-abcd"; rehash(rec)
        self.assertFalse(bic.check(rec, as_of=NOW)["ok"])

    def test_bytes_bool_and_zero_rejected(self):
        for bad in (True, 0, -1, 1.5):
            rec = make(); rec["inputs"][0]["bytes"] = bad; rehash(rec)
            self.assertFalse(bic.check(rec, as_of=NOW)["ok"], bad)

    def test_future_start_rejected(self):
        rec = make()
        rec["started_at"] = "2026-12-25T20:40:00+08:00"
        rec["run_id"] = "backup-run-2026-12-25-abcd"; rehash(rec)
        self.assertFalse(bic.check(rec, as_of=NOW)["ok"])

    def test_extra_top_key_rejected(self):
        rec = make(); rec["price"] = 9; rehash(rec)
        self.assertFalse(bic.check(rec, as_of=NOW)["ok"])


if __name__ == "__main__":
    unittest.main()
