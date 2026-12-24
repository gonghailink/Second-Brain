#!/usr/bin/env python3
import copy
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from blind_check import validate


def rows(prefix, n=3):
    return [{"qid": f"q{i}", "top": [f"{prefix}-doc{i}", f"{prefix}-alt{i}"],
             "scores": [0.9, 0.5],
             "response_hash": ("%064x" % (hash((prefix, i)) & (1 << 64) - 1))}
            for i in range(n)]


def good():
    return {
        "package_id": "blind-pkg-1",
        "sealed_at": "2026-12-24T18:00:00+08:00",
        "prepared_at": "2026-12-24T18:05:00+08:00",
        "prepared_by": "sealer-seat",
        "collector": "liudi-seat",
        "seal_holder": "sentinel",
        "scorer": "deeprhys-chair",
        "judge": "judge-seat",
        "price": None,
        "labels": {"A": rows("a"), "B": rows("b")},
    }


class BlindCheckTest(unittest.TestCase):
    def test_ready(self):
        r = validate(good(), expected=3)
        self.assertEqual(r["verdict"], "blind_ready", r)
        self.assertFalse(r["flips_true_number"])

    def test_not_prepared_and_synthetic(self):
        self.assertEqual(validate({})["verdict"], "not_prepared")
        p = good(); p["synthetic"] = True
        self.assertEqual(validate(p, 3)["verdict"], "synthetic_not_counted")

    def test_identity_gold_credential_rejected_no_echo(self):
        p = good(); p["labels"]["A"][0]["engine"] = "secret-engine-name"
        p["labels"]["B"][0]["gold"] = "doc1"
        p["api_key"] = "sk-should-not-echo"
        r = validate(p, 3)
        self.assertEqual(r["verdict"], "invalid")
        blob = json.dumps(r)
        self.assertNotIn("secret-engine-name", blob)
        self.assertNotIn("sk-should-not-echo", blob)

    def test_row_field_whitelist(self):
        p = good(); p["labels"]["A"][0]["note"] = "hi"
        self.assertEqual(validate(p, 3)["verdict"], "invalid")

    def test_knowers_cannot_score_or_judge(self):
        for field in ("prepared_by", "collector", "seal_holder"):
            p = good(); p[field] = p["scorer"]
            self.assertEqual(validate(p, 3)["verdict"], "invalid", field)
            p = good(); p[field] = p["judge"]
            self.assertEqual(validate(p, 3)["verdict"], "invalid", field)
        p = good(); p["judge"] = p["scorer"]
        self.assertEqual(validate(p, 3)["verdict"], "invalid")

    def test_already_scored_or_unblinded_invalid(self):
        for field in ("scored_at", "judged_at", "unblinded_at"):
            p = good(); p[field] = "2026-12-24T19:00:00+08:00"
            self.assertEqual(validate(p, 3)["verdict"], "invalid", field)

    def test_timing_and_timezone(self):
        p = good(); p["prepared_at"] = "2026-12-24T17:00:00+08:00"
        self.assertEqual(validate(p, 3)["verdict"], "invalid")
        p = good(); p["sealed_at"] = "2026-12-24T18:00:00"
        self.assertEqual(validate(p, 3)["verdict"], "invalid")

    def test_question_sets_must_match(self):
        p = good(); p["labels"]["B"][0]["qid"] = "qX"
        self.assertEqual(validate(p, 3)["verdict"], "invalid")

    def test_same_hash_both_sides_invalid(self):
        p = good()
        p["labels"]["B"][0]["response_hash"] = \
            p["labels"]["A"][0]["response_hash"]
        self.assertEqual(validate(p, 3)["verdict"], "invalid")

    def test_all_identical_copy_invalid_partial_ok(self):
        p = good(); p["labels"]["B"] = copy.deepcopy(p["labels"]["A"])
        for row in p["labels"]["B"]:
            row.pop("response_hash")
        self.assertEqual(validate(p, 3)["verdict"], "invalid")
        p = good()
        p["labels"]["B"][0]["top"] = list(p["labels"]["A"][0]["top"])
        p["labels"]["B"][0]["scores"] = list(p["labels"]["A"][0]["scores"])
        self.assertEqual(validate(p, 3)["verdict"], "blind_ready")

    def test_missing_and_short_incomplete(self):
        p = good()
        p["labels"]["A"][0] = {"qid": "q0", "top": [], "scores": [],
                               "status": "missing"}
        self.assertEqual(validate(p, 3)["verdict"], "incomplete")
        self.assertEqual(validate(good(), 100)["verdict"], "incomplete")

    def test_bad_rows(self):
        p = good(); p["labels"]["A"][0]["scores"] = [0.5, 0.9]
        self.assertEqual(validate(p, 3)["verdict"], "invalid")
        p = good(); p["labels"]["A"][0]["top"] = []
        p["labels"]["A"][0]["scores"] = []
        self.assertEqual(validate(p, 3)["verdict"], "invalid")
        p = good(); p["labels"]["A"].append(dict(p["labels"]["A"][0]))
        self.assertEqual(validate(p, 3)["verdict"], "invalid")
        p = good(); p["price"] = 9
        self.assertEqual(validate(p, 3)["verdict"], "invalid")
        p = good(); p["package_id"] = "exa-vs-ours"
        self.assertEqual(validate(p, 3)["verdict"], "invalid")

    def test_cli_exit_codes(self):
        here = Path(__file__).parent
        with tempfile.TemporaryDirectory() as d:
            f = Path(d) / "pkg.json"
            f.write_text(json.dumps(good()))
            ok = subprocess.run([sys.executable, str(here / "blind_check.py"),
                                 str(f), "--expected", "3"],
                                capture_output=True, text=True)
            self.assertEqual(ok.returncode, 0, ok.stdout + ok.stderr)
            smoke = subprocess.run([sys.executable,
                                    str(here / "blind_check.py")],
                                   capture_output=True, text=True)
            self.assertEqual(smoke.returncode, 1)
            self.assertIn("not_prepared", smoke.stdout)
            bad = subprocess.run([sys.executable,
                                  str(here / "blind_check.py"),
                                  str(Path(d) / "nope.json")],
                                 capture_output=True, text=True)
            self.assertEqual(bad.returncode, 2)


if __name__ == "__main__":
    unittest.main()
