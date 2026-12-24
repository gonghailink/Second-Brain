import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from judge_check import check_judge


def record(rows=None, **over):
    rec = {
        "judge": "deeprhys-chair",
        "collector": "liudi-seat",
        "seal_holder": "sentinel",
        "sealed_at": "2026-12-24T10:00:00+08:00",
        "judged_at": "2026-12-24T11:00:00+08:00",
        "expected_questions": 2,
        "price": None,
        "rows": rows if rows is not None else [
            {"qid": "Q1", "label": "A", "level": "L1",
             "judged_by": "deeprhys-chair"},
            {"qid": "Q2", "label": "A", "level": "L4",
             "judged_by": "deeprhys-chair"},
            {"qid": "Q1", "label": "B", "level": "L2",
             "judged_by": "deeprhys-chair",
             "rationale": "same named doc, other page"},
            {"qid": "Q2", "label": "B", "false_accept": False,
             "judged_by": "deeprhys-chair"},
        ],
    }
    rec.update(over)
    return rec


class JudgeCheckTest(unittest.TestCase):
    def test_ready_recomputes_hits(self):
        r = check_judge(record())
        self.assertEqual(r["verdict"], "judge_ready")
        self.assertEqual(r["hits"], {"A": 1, "B": 1})
        self.assertFalse(r["flips_true_number"])

    def test_three_seats_distinct(self):
        r = check_judge(record(collector="deeprhys-chair"))
        self.assertEqual(r["verdict"], "invalid")
        r = check_judge(record(seal_holder="liudi-seat"))
        self.assertEqual(r["verdict"], "invalid")

    def test_backup_needs_reason_and_distinct(self):
        r = check_judge(record(backup_judge="55b"))
        self.assertEqual(r["verdict"], "invalid")
        r = check_judge(record(backup_judge="55b",
                               backup_reason="judge unavailable"))
        self.assertEqual(r["verdict"], "judge_ready")
        r = check_judge(record(backup_judge="sentinel",
                               backup_reason="x"))
        self.assertEqual(r["verdict"], "invalid")

    def test_backup_may_judge_rows(self):
        rows = record()["rows"]
        rows[0]["judged_by"] = "55b"
        r = check_judge(record(rows=rows, backup_judge="55b",
                               backup_reason="judge unavailable"))
        self.assertEqual(r["verdict"], "judge_ready")
        r = check_judge(record(rows=rows))
        self.assertEqual(r["verdict"], "invalid")

    def test_collector_cannot_judge(self):
        rows = record()["rows"]
        rows[0]["judged_by"] = "liudi-seat"
        self.assertEqual(check_judge(record(rows=rows))["verdict"],
                         "invalid")

    def test_timing_seal_then_judge_then_unblind(self):
        r = check_judge(record(
            judged_at="2026-12-24T09:00:00+08:00"))
        self.assertEqual(r["verdict"], "invalid")
        r = check_judge(record(
            unblinded_at="2026-12-24T10:30:00+08:00"))
        self.assertEqual(r["verdict"], "invalid")
        r = check_judge(record(judged_at="2026-12-24T11:00:00"))
        self.assertEqual(r["verdict"], "invalid")

    def test_identity_leak_rejected(self):
        rows = record()["rows"]
        rows[0]["ours"] = True
        self.assertEqual(check_judge(record(rows=rows))["verdict"],
                         "invalid")

    def test_pending_and_short_are_incomplete(self):
        rows = record()["rows"]
        rows[1] = {"qid": "Q2", "label": "A", "pending": True,
                   "judged_by": "deeprhys-chair"}
        r = check_judge(record(rows=rows))
        self.assertEqual(r["verdict"], "incomplete")
        r = check_judge(record(rows=record()["rows"][:2]))
        self.assertEqual(r["verdict"], "incomplete")

    def test_rationale_for_nonexact_and_false_accept(self):
        rows = record()["rows"]
        del rows[2]["rationale"]
        self.assertEqual(check_judge(record(rows=rows))["verdict"],
                         "invalid")
        rows = record()["rows"]
        rows[3]["false_accept"] = True
        self.assertEqual(check_judge(record(rows=rows))["verdict"],
                         "invalid")
        rows[3]["rationale"] = "top1 pretends an answer exists"
        r = check_judge(record(rows=rows))
        self.assertEqual(r["verdict"], "judge_ready")
        self.assertEqual(r["false_accepts"]["B"], 1)

    def test_claims_recomputed(self):
        r = check_judge(record(hits_claim={"A": 2, "B": 1}))
        self.assertEqual(r["verdict"], "invalid")
        r = check_judge(record(hits_claim={"A": 1, "B": 1}))
        self.assertEqual(r["verdict"], "judge_ready")
        rows = record()["rows"]
        rows[1]["hit_claim"] = True
        self.assertEqual(check_judge(record(rows=rows))["verdict"],
                         "invalid")

    def test_duplicate_bad_level_credential_synthetic(self):
        rows = record()["rows"] + [record()["rows"][0]]
        self.assertEqual(check_judge(record(rows=rows))["verdict"],
                         "invalid")
        rows = record()["rows"]
        rows[0]["level"] = "L9"
        self.assertEqual(check_judge(record(rows=rows))["verdict"],
                         "invalid")
        r = check_judge(record(api_key="should-not-echo"))
        self.assertEqual(r["verdict"], "invalid")
        self.assertNotIn("should-not-echo", json.dumps(r))
        r = check_judge(record(synthetic=True))
        self.assertEqual(r["verdict"], "synthetic_not_counted")
        r = check_judge(record(price=9))
        self.assertEqual(r["verdict"], "invalid")

    def test_cli_exit_codes(self):
        here = Path(__file__).parent
        out = subprocess.run(
            [sys.executable, "-B", str(here / "judge_check.py")],
            capture_output=True, text=True)
        self.assertEqual(out.returncode, 1)
        self.assertIn("not_judged", out.stdout)
        with tempfile.TemporaryDirectory() as td:
            good = Path(td) / "good.json"
            good.write_text(json.dumps(record()), encoding="utf-8")
            out = subprocess.run(
                [sys.executable, "-B", str(here / "judge_check.py"),
                 str(good)], capture_output=True, text=True)
            self.assertEqual(out.returncode, 0, out.stdout)
            bad = Path(td) / "bad.json"
            bad.write_text("{nope", encoding="utf-8")
            out = subprocess.run(
                [sys.executable, "-B", str(here / "judge_check.py"),
                 str(bad)], capture_output=True, text=True)
            self.assertEqual(out.returncode, 2)


if __name__ == "__main__":
    unittest.main()
