import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

import candidate_check as cc

H = "a" * 64
TS = "2026-12-24T18:00:00+08:00"


def row(qid="Q01", **kw):
    r = {"qid": qid, "top": ["d1", "d2"], "scores": [0.9, 0.5],
         "collected_at": TS, "route": "ours", "response_hash": H}
    r.update(kw)
    return r


class CandidateCheckTest(unittest.TestCase):
    def test_complete_against_registry(self):
        rep = cc.validate([row("Q01"), row("Q02")], ["Q01", "Q02"])
        self.assertEqual(rep["verdict"], "complete")
        self.assertEqual(rep["collected"], 2)

    def test_absent_is_incomplete_not_fabricated(self):
        rep = cc.validate([row("Q01")], ["Q01", "Q02"])
        self.assertEqual(rep["verdict"], "incomplete")
        self.assertEqual(rep["absent"], ["Q02"])

    def test_missing_marked_after_retry_cap(self):
        m = {"qid": "Q02", "top": [], "scores": [], "route": "ours",
             "status": "missing", "retries": 2}
        rep = cc.validate([row("Q01"), m], ["Q01", "Q02"])
        self.assertEqual(rep["verdict"], "incomplete")
        self.assertEqual(rep["missing_marked"], ["Q02"])
        early = cc.validate([dict(m, retries=1)], ["Q02"])
        self.assertEqual(early["verdict"], "invalid")

    def test_top_scores_shape_and_rank_order(self):
        self.assertEqual(cc.validate([row(top=["d1"] * 6, scores=[.9] * 6)])["verdict"], "invalid")
        self.assertEqual(cc.validate([row(scores=[0.5, 0.9])])["verdict"], "invalid")
        self.assertEqual(cc.validate([row(top=["d1", "d1"])])["verdict"], "invalid")
        self.assertEqual(cc.validate([row(scores=[0.9])])["verdict"], "invalid")

    def test_hash_timestamp_route_validated(self):
        self.assertEqual(cc.validate([row(response_hash="xyz")])["verdict"], "invalid")
        self.assertEqual(cc.validate([row(collected_at="2026-12-24 18:00")])["verdict"], "invalid")
        self.assertEqual(cc.validate([row(collected_at="2026-12-24T18:00:00")])["verdict"], "invalid")
        self.assertEqual(cc.validate([row(route="bm25")])["verdict"], "invalid")

    def test_credential_and_blind_identity_rejected(self):
        self.assertEqual(cc.validate([row(api_key="x")])["verdict"], "invalid")
        self.assertEqual(cc.validate([row(route="A", engine="exa")], blind=True)["verdict"], "invalid")
        self.assertEqual(cc.validate([row(route="ours")], blind=True)["verdict"], "invalid")
        self.assertEqual(cc.validate([row(route="A")], blind=True)["verdict"], "complete")

    def test_synthetic_never_counts(self):
        rep = cc.validate([{"qid": "Q01", "synthetic": True}], ["Q01"])
        self.assertEqual(rep["verdict"], "synthetic_not_counted")
        self.assertEqual(rep["collected"], 0)

    def test_duplicate_and_unknown_qid(self):
        self.assertEqual(cc.validate([row(), row()], ["Q01"])["verdict"], "invalid")
        self.assertEqual(cc.validate([row("Q99")], ["Q01"])["verdict"], "invalid")

    def test_cli_jsonl_and_exit_codes(self):
        with tempfile.TemporaryDirectory() as td:
            p = Path(td) / "ours.jsonl"
            p.write_text(json.dumps(row("Q01")) + "\n", encoding="utf-8")
            here = Path(__file__).parent
            ok = subprocess.run([sys.executable, str(here / "candidate_check.py"),
                                 str(p), "--expected", "1"],
                                capture_output=True, text=True)
            self.assertEqual(ok.returncode, 0, ok.stdout + ok.stderr)
            self.assertIn("COMPLETE", ok.stdout)
            bad = subprocess.run([sys.executable, str(here / "candidate_check.py"),
                                  str(Path(td) / "nope.jsonl")],
                                 capture_output=True, text=True)
            self.assertEqual(bad.returncode, 2)


if __name__ == "__main__":
    unittest.main()
