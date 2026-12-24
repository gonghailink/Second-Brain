import copy, hashlib, unittest
from datetime import datetime, timedelta, timezone

import backup_output_check as boc

CST = timezone(timedelta(hours=8))
AS_OF = datetime(2026, 12, 24, 21, 0, tzinfo=CST)


def valid():
    outs = []
    for i, cat in enumerate(boc.CATEGORIES):
        outs.append({
            "output_id": f"backup-output-{cat.replace('_', '-')}",
            "category": cat, "format": "encrypted_archive",
            "content_sha256": hashlib.sha256(cat.encode()).hexdigest(),
            "bytes": 1000 + i, "written_at": "2026-12-24T20:30:00+08:00",
            "destination_ref": f"r2:nexuscloud/backup/{cat}.age",
            "encrypted": True, "checksum_verified": True})
    rec = {"output_version": 1, "kind": boc.OUTPUT_KIND,
           "run_id": "backup-run-2026-12-24-night1",
           "started_at": "2026-12-24T20:00:00+08:00",
           "finished_at": "2026-12-24T20:45:00+08:00",
           "runner": "scheduled-job", "outputs": outs,
           "declared_output_count": len(outs),
           "declared_total_bytes": sum(o["bytes"] for o in outs),
           "declared_categories_covered": sorted(boc.CATEGORIES),
           "synthetic": False}
    rec["output_hash"] = boc.output_hash(rec)
    return rec


def rehash(rec):
    rec["declared_output_count"] = len(rec["outputs"])
    rec["declared_total_bytes"] = sum(o["bytes"] for o in rec["outputs"]
                                      if isinstance(o.get("bytes"), int))
    rec["declared_categories_covered"] = sorted(
        {o["category"] for o in rec["outputs"] if o.get("category") in boc.CATEGORIES})
    rec["output_hash"] = boc.output_hash(rec)
    return rec


class OutputCheck(unittest.TestCase):
    def chk(self, rec, **kw):
        return boc.check(rec, as_of=AS_OF, **kw)

    def test_valid(self):
        r = self.chk(valid())
        self.assertTrue(r["ok"], r)
        self.assertEqual(r["verdict"], "outputs_complete")
        self.assertFalse(r["flips_true_number"])
        self.assertIsNone(r["price"])

    def test_empty_no_outputs(self):
        r = self.chk(None)
        self.assertEqual(r["verdict"], "no_outputs")
        self.assertFalse(r["ok"])

    def test_synthetic_never_counts(self):
        rec = valid(); rec["synthetic"] = True; rehash(rec)
        self.assertEqual(self.chk(rec)["verdict"], "synthetic")

    def test_missing_category(self):
        rec = valid(); rec["outputs"] = rec["outputs"][:-1]; rehash(rec)
        r = self.chk(rec)
        self.assertFalse(r["ok"]); self.assertIn("ledger", r["missing_categories"])

    def test_unencrypted_rejected(self):
        rec = valid(); rec["outputs"][0]["encrypted"] = False; rehash(rec)
        self.assertFalse(self.chk(rec)["ok"])

    def test_unverified_checksum_rejected(self):
        rec = valid(); rec["outputs"][1]["checksum_verified"] = False; rehash(rec)
        self.assertFalse(self.chk(rec)["ok"])

    def test_written_before_window_rejected(self):
        rec = valid(); rec["outputs"][0]["written_at"] = "2026-12-24T19:00:00+08:00"; rehash(rec)
        self.assertFalse(self.chk(rec)["ok"])

    def test_written_after_window_rejected(self):
        rec = valid(); rec["outputs"][0]["written_at"] = "2026-12-24T21:30:00+08:00"; rehash(rec)
        self.assertFalse(self.chk(rec)["ok"])

    def test_duplicate_sha_rejected(self):
        rec = valid(); rec["outputs"][1]["content_sha256"] = rec["outputs"][0]["content_sha256"]; rehash(rec)
        self.assertFalse(self.chk(rec)["ok"])

    def test_duplicate_id_rejected(self):
        rec = valid(); rec["outputs"][1]["output_id"] = rec["outputs"][0]["output_id"]; rehash(rec)
        self.assertFalse(self.chk(rec)["ok"])

    def test_declared_count_drift(self):
        rec = valid(); rec["declared_output_count"] = 99
        rec["output_hash"] = boc.output_hash(rec)
        self.assertFalse(self.chk(rec)["ok"])

    def test_hash_tamper(self):
        rec = valid(); rec["outputs"][0]["bytes"] += 1
        self.assertFalse(self.chk(rec)["ok"])

    def test_stale_output(self):
        rec = valid()
        r = boc.check(rec, as_of=AS_OF + timedelta(days=30))
        self.assertEqual(r["verdict"], "stale_output")

    def test_credential_field_rejected_no_echo(self):
        rec = valid(); rec["api_key"] = "secret-value-xyz"
        r = self.chk(rec)
        self.assertFalse(r["ok"])
        self.assertNotIn("secret-value-xyz", str(r))

    def test_bad_destination_ref(self):
        rec = valid(); rec["outputs"][0]["destination_ref"] = "ftp://x/y"; rehash(rec)
        self.assertFalse(self.chk(rec)["ok"])

    def test_https_credential_ref_rejected(self):
        rec = valid(); rec["outputs"][0]["destination_ref"] = "https://user:pass@example.com/x"; rehash(rec)
        self.assertFalse(self.chk(rec)["ok"])

    def test_run_id_date_mismatch(self):
        rec = valid(); rec["run_id"] = "backup-run-2026-12-23-night1"; rehash(rec)
        self.assertFalse(self.chk(rec)["ok"])

    def test_finished_before_started(self):
        rec = valid(); rec["finished_at"] = "2026-12-24T19:00:00+08:00"; rehash(rec)
        self.assertFalse(self.chk(rec)["ok"])

    def test_zero_bytes_rejected(self):
        rec = valid(); rec["outputs"][0]["bytes"] = 0; rehash(rec)
        self.assertFalse(self.chk(rec)["ok"])


if __name__ == "__main__":
    unittest.main()
