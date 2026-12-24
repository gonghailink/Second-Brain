#!/usr/bin/env python3
import copy
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

from contrast_check import check_contrast

HERE = Path(__file__).parent


def record(route="A"):
    return {"route": route, "route_decided_by": "deeprhys-chair",
            "decided_at": "2026-12-24T18:00:00+08:00",
            "key_approved": True, "gw_whitelist_registered": True,
            "definition_change_registered": True, "price": None}


def row(qid, route="A", h="a" * 64, **kw):
    r = {"qid": qid, "top": ["doc1", "doc2"], "scores": [0.9, 0.5],
         "collected_at": "2026-12-24T18:05:00+08:00", "route": route,
         "response_hash": h, "retries": 0}
    r.update(kw)
    return r


class ContrastCheckTest(unittest.TestCase):
    def test_ready_paired(self):
        c = [row("Q001", h="a" * 64), row("Q002", h="b" * 64)]
        o = [row("Q001", route="ours", h="c" * 64),
             row("Q002", route="ours", h="d" * 64)]
        r = check_contrast(record(), c, o, expected=2)
        self.assertEqual(r["verdict"], "contrast_ready")
        self.assertTrue(r["paired"])
        self.assertFalse(r["flips_true_number"])

    def test_route_d_excluded_and_bad_route(self):
        self.assertEqual(check_contrast(record("D"))["verdict"], "invalid")
        self.assertEqual(check_contrast(record("Z"))["verdict"], "invalid")

    def test_key_route_holds(self):
        rec = record("B")
        rec["key_approved"] = False
        rec["gw_whitelist_registered"] = False
        r = check_contrast(rec, [row("Q001", route="B")], expected=1)
        self.assertEqual(r["verdict"], "hold_route_unapproved")
        self.assertEqual(len(r["holds"]), 2)

    def test_route_c_needs_definition_change(self):
        rec = record("C")
        rec["definition_change_registered"] = False
        r = check_contrast(rec, [row("Q001", route="C")], expected=1)
        self.assertEqual(r["verdict"], "hold_route_unapproved")
        rec["definition_change_registered"] = True
        r = check_contrast(rec, [row("Q001", route="C")], expected=1)
        self.assertEqual(r["verdict"], "contrast_ready")

    def test_undecided_route_holds(self):
        rec = record()
        del rec["route_decided_by"], rec["decided_at"]
        r = check_contrast(rec, [row("Q001")], expected=1)
        self.assertEqual(r["verdict"], "hold_route_unapproved")

    def test_bm25_impersonation_and_route_mismatch(self):
        r = check_contrast(record(), [row("Q001", provider="bm25")], expected=1)
        self.assertEqual(r["verdict"], "invalid")
        r = check_contrast(record(), [row("Q001", route="C")], expected=1)
        self.assertEqual(r["verdict"], "invalid")

    def test_pairing_and_shared_hash(self):
        c = [row("Q001"), row("Q002", h="b" * 64)]
        o = [row("Q001", route="ours")]
        r = check_contrast(record(), c, o, expected=2)
        self.assertEqual(r["verdict"], "invalid")
        self.assertFalse(r["paired"])
        o = [row("Q001", route="ours"), row("Q002", route="ours", h="e" * 64)]
        r = check_contrast(record(), c, o, expected=2)
        self.assertEqual(r["verdict"], "invalid")  # Q001 same hash both sides

    def test_refusal_must_be_collected(self):
        r = check_contrast(record(), [row("Q001")], expected=1,
                           refusal_qids=["Q099"])
        self.assertEqual(r["verdict"], "invalid")
        r = check_contrast(record(), [row("Q099")], expected=1,
                           refusal_qids=["Q099"])
        self.assertEqual(r["verdict"], "contrast_ready")

    def test_missing_and_incomplete(self):
        miss = row("Q002", status="missing", top=[], scores=[], retries=2)
        r = check_contrast(record(), [row("Q001"), miss], expected=2)
        self.assertEqual(r["verdict"], "incomplete")
        self.assertEqual(r["missing_marked"], ["Q002"])
        early = row("Q002", status="missing", top=[], scores=[], retries=1)
        r = check_contrast(record(), [row("Q001"), early], expected=2)
        self.assertEqual(r["verdict"], "invalid")
        r = check_contrast(record(), [row("Q001")], expected=100)
        self.assertEqual(r["verdict"], "incomplete")

    def test_credential_rejected_not_echoed_and_synthetic(self):
        rec = record()
        rec["api_key"] = "should-not-echo"
        r = check_contrast(rec, [row("Q001")], expected=1)
        self.assertEqual(r["verdict"], "invalid")
        self.assertNotIn("should-not-echo", json.dumps(r))
        r = check_contrast(record(), [row("Q001", synthetic=True)], expected=1)
        self.assertEqual(r["verdict"], "synthetic_not_counted")

    def test_bad_row_shapes(self):
        for bad in (row("Q001", top=[]), row("Q001", scores=[0.9]),
                    row("Q001", response_hash="XYZ"),
                    row("Q001", collected_at="2026-12-24 18:05"),
                    row("Q001", retries=3)):
            r = check_contrast(record(), [bad], expected=1)
            self.assertEqual(r["verdict"], "invalid", bad)

    def test_cli_exit_codes(self):
        def run(*args):
            return subprocess.run(
                [sys.executable, str(HERE / "contrast_check.py"), *args],
                capture_output=True, text=True)
        self.assertEqual(run().returncode, 1)  # not_collected
        with tempfile.TemporaryDirectory() as td:
            rec = Path(td) / "rec.json"
            rec.write_text(json.dumps(record()))
            rows = Path(td) / "contrast.jsonl"
            rows.write_text(json.dumps(row("Q001")) + "\n")
            ok = run(str(rec), "--contrast", str(rows), "--expected", "1")
            self.assertEqual(ok.returncode, 0, ok.stdout + ok.stderr)
            self.assertIn("contrast_ready", ok.stdout)
            self.assertEqual(run(str(Path(td) / "nope.json")).returncode, 2)


if __name__ == "__main__":
    unittest.main()
