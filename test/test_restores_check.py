#!/usr/bin/env python3
import copy
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from restores_check import check_restores, restores_digest

HASH = "a" * 64


def drill(at, source, **over):
    d = {"drilled_at": at, "drilled_by": "sentinel",
         "source_location": source,
         "target_location": "scratch-1",
         "restored_hash": HASH, "restored_bytes": 4096,
         "contents_opened": False, "result": "pass",
         "incident_ref": None, "cleaned_up": True}
    d.update(over)
    return d


def record(**over):
    rec = {
        "restores_id": "semantic-restores-1",
        "item": "semantic_contrast100", "price": None,
        "artifact_hash": HASH, "artifact_bytes": 4096,
        "archived_at": "2026-12-01T10:00:00+08:00",
        "archived_by": "liudi-seat", "interval_days": 30,
        "copy_locations": ["loc-a", "loc-b"],
        "as_of": "2026-12-24T21:44:00+08:00",
        "declared_total_drills": 2,
        "declared_last_drill_at": "2026-12-20T10:00:00+08:00",
        "drills": [
            drill("2026-12-10T10:00:00+08:00", "loc-a"),
            drill("2026-12-20T10:00:00+08:00", "loc-b",
                  target_location="scratch-2"),
        ],
    }
    rec.update(over)
    rec["restores_hash"] = restores_digest(rec)
    return rec


class RestoresTest(unittest.TestCase):
    def test_valid(self):
        r = check_restores(record())
        self.assertEqual(r["verdict"], "restores_valid", r)
        self.assertFalse(r["flips_true_number"])
        self.assertEqual(r["true_number"], "0/68")

    def test_absent_honest(self):
        self.assertEqual(check_restores(None)["verdict"],
                         "no_restores_record")
        self.assertEqual(check_restores({})["verdict"],
                         "no_restores_record")

    def test_synthetic_never_counts(self):
        r = check_restores(record(synthetic=True))
        self.assertEqual(r["verdict"], "synthetic_not_counted")

    def test_never_drilled_incomplete(self):
        rec = record(drills=[drill(
            "2026-12-10T10:00:00+08:00", "loc-a")],
            declared_total_drills=1,
            declared_last_drill_at="2026-12-10T10:00:00+08:00")
        r = check_restores(rec)
        self.assertEqual(r["verdict"], "restores_incomplete")
        self.assertEqual(r["never_drilled"], ["loc-b"])

    def test_stale_drill_incomplete(self):
        r = check_restores(record(
            as_of="2027-03-01T10:00:00+08:00"))
        self.assertEqual(r["verdict"], "restores_incomplete")
        self.assertEqual(sorted(r["stale_locations"]),
                         ["loc-a", "loc-b"])

    def test_failed_latest_not_rounded_up(self):
        rec = record()
        rec["drills"].append(drill(
            "2026-12-22T10:00:00+08:00", "loc-a",
            restored_hash="b" * 64, result="fail",
            incident_ref="INC-1"))
        rec["declared_total_drills"] = 3
        rec["declared_last_drill_at"] = \
            "2026-12-22T10:00:00+08:00"
        rec["restores_hash"] = restores_digest(rec)
        r = check_restores(rec)
        self.assertEqual(r["verdict"], "restores_failed")
        self.assertEqual(r["failed_locations"], ["loc-a"])

    def test_fail_without_incident_invalid(self):
        rec = record()
        rec["drills"][0].update(result="fail",
                                restored_hash="b" * 64)
        rec["restores_hash"] = restores_digest(rec)
        self.assertEqual(check_restores(rec)["verdict"],
                         "invalid")

    def test_pass_hash_mismatch_invalid(self):
        rec = record()
        rec["drills"][0]["restored_hash"] = "b" * 64
        rec["restores_hash"] = restores_digest(rec)
        self.assertEqual(check_restores(rec)["verdict"],
                         "invalid")

    def test_contents_opened_invalid(self):
        rec = record()
        rec["drills"][0]["contents_opened"] = True
        rec["restores_hash"] = restores_digest(rec)
        self.assertEqual(check_restores(rec)["verdict"],
                         "invalid")

    def test_target_over_archive_invalid(self):
        rec = record()
        rec["drills"][0]["target_location"] = "loc-b"
        rec["restores_hash"] = restores_digest(rec)
        self.assertEqual(check_restores(rec)["verdict"],
                         "invalid")

    def test_archiver_cannot_drill(self):
        rec = record()
        rec["drills"][0]["drilled_by"] = "liudi-seat"
        rec["restores_hash"] = restores_digest(rec)
        self.assertEqual(check_restores(rec)["verdict"],
                         "invalid")

    def test_not_cleaned_up_invalid(self):
        rec = record()
        rec["drills"][0]["cleaned_up"] = False
        rec["restores_hash"] = restores_digest(rec)
        self.assertEqual(check_restores(rec)["verdict"],
                         "invalid")

    def test_declared_drift_and_tamper_invalid(self):
        rec = record(declared_total_drills=9)
        self.assertEqual(check_restores(rec)["verdict"],
                         "invalid")
        rec = record()
        rec["artifact_bytes"] = 1
        self.assertEqual(check_restores(rec)["verdict"],
                         "invalid")

    def test_forbidden_and_price(self):
        rec = record()
        rec["drills"][0]["seal_key"] = "x"
        rec["restores_hash"] = restores_digest(rec)
        r = check_restores(rec)
        self.assertEqual(r["verdict"], "invalid")
        self.assertNotIn('"x"', json.dumps(r))
        self.assertEqual(
            check_restores(record(price=1))["verdict"],
            "invalid")

    def test_missed_window_gap_invalid(self):
        rec = record(
            as_of="2027-02-20T10:00:00+08:00",
            declared_total_drills=3,
            declared_last_drill_at="2027-02-10T10:00:00+08:00",
            drills=[
                drill("2026-12-10T10:00:00+08:00", "loc-a"),
                drill("2026-12-20T10:00:00+08:00", "loc-b"),
                drill("2027-02-10T10:00:00+08:00", "loc-a"),
            ])
        self.assertEqual(check_restores(rec)["verdict"],
                         "invalid")

    def test_cli_dry_run_and_file(self):
        here = Path(__file__).parent
        p = subprocess.run(
            [sys.executable, str(here / "restores_check.py")],
            capture_output=True, text=True)
        self.assertEqual(p.returncode, 1)
        self.assertIn("no_restores_record", p.stdout)
        with tempfile.NamedTemporaryFile(
                "w", suffix=".json", delete=False) as f:
            json.dump(record(), f)
            name = f.name
        p = subprocess.run(
            [sys.executable, str(here / "restores_check.py"),
             name], capture_output=True, text=True)
        self.assertEqual(p.returncode, 0, p.stdout + p.stderr)


if __name__ == "__main__":
    unittest.main()
