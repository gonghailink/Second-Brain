#!/usr/bin/env python3
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from blind_score import load_rows, score_blind

LABELS = {"source": "gold-file", "date": "2026-12-24", "calibre": "frozen-v1"}


def gold():
    return [
        {"qid": "Q01", "gold": "doc1", "cross_lang": True, **LABELS},
        {"qid": "Q02", "gold": "doc2", **LABELS},
        {"qid": "Q03", "gold": "NONE", **LABELS},
        {"qid": "Q04", "gold": "doc4", "comparable": False, **LABELS},
    ]


def route(rows):
    return [{"qid": q, "top": t, "scores": s} for q, t, s in rows]


class BlindScoreTest(unittest.TestCase):
    def test_complete_blind_metrics_pending_unblind(self):
        a = route([("Q01", ["doc1", "x"], [0.9, 0.1]),
                   ("Q02", ["x", "doc2"], [0.8, 0.7]),
                   ("Q03", [], [])])
        b = route([("Q01", ["x"], [9.0]), ("Q02", ["doc2"], [8.0]),
                   ("Q03", ["y"], [0.39])])
        r = score_blind(gold(), {"A": a, "B": b})
        self.assertEqual(r["verdict"], "pending_unblind")
        self.assertTrue(r["complete"])
        self.assertEqual(r["excluded_missing_corpus"], ["Q04"])
        self.assertEqual((r["per_label"]["A"]["top1_hits"],
                          r["per_label"]["A"]["top5_hits"]), (1, 2))
        self.assertEqual(r["per_label"]["A"]["cross_lang_top1_rate"], 1.0)
        self.assertEqual(r["per_label"]["B"]["far"], 0.0)  # 0.39 < 0.40 refusal ok
        self.assertEqual(r["top1_gap"], 0)
        self.assertEqual(r["per_question_top1"],
                         {"A": 1, "B": 1, "tie": 0, "neither": 0})

    def test_false_accept_at_threshold(self):
        a = route([("Q01", ["doc1"], [0.9]), ("Q02", ["doc2"], [0.9]),
                   ("Q03", ["y"], [0.40])])
        r = score_blind(gold(), {"A": a, "B": a})
        self.assertEqual(r["per_label"]["A"]["false_accepts"], 1)
        self.assertEqual(r["per_label"]["A"]["far"], 1.0)

    def test_missing_is_incomplete_not_fabricated(self):
        r = score_blind(gold(), {"A": [], "B": []})
        self.assertEqual(r["verdict"], "incomplete")
        self.assertEqual(r["per_label"]["A"]["missing"], ["Q01", "Q02", "Q03"])
        self.assertEqual(r["per_label"]["A"]["top1_rate"], 0.0)

    def test_identity_field_breaks_blinding(self):
        a = [{"qid": "Q01", "top": ["doc1"], "scores": [0.9], "engine": "ours"}]
        r = score_blind(gold(), {"A": a, "B": []})
        self.assertEqual(r["verdict"], "invalid")
        self.assertTrue(any("identity" in e for e in r["errors"]))

    def test_labels_required_and_bad_date(self):
        g = gold()
        del g[0]["source"]
        g[1]["date"] = "2026-13-01"
        r = score_blind(g, {"A": [], "B": []})
        self.assertEqual(r["verdict"], "invalid")
        self.assertGreaterEqual(len(r["errors"]), 2)

    def test_synthetic_never_scores(self):
        g = [{"qid": "Q01", "gold": "d", "synthetic": True, **LABELS}]
        a = [{"qid": "Q01", "top": ["d"], "scores": [1.0], "synthetic": True}]
        r = score_blind(g, {"A": a, "B": a})
        self.assertEqual(r["verdict"], "synthetic_not_scored")
        self.assertEqual(r["synthetic_excluded"], 3)
        self.assertIsNone(r["per_label"]["A"]["top1_rate"])

    def test_duplicate_and_score_mismatch_invalid(self):
        a = route([("Q01", ["doc1", "doc1"], [0.9]),
                    ("Q01", ["doc1"], [0.9])])
        r = score_blind(gold(), {"A": a, "B": []})
        self.assertEqual(r["verdict"], "invalid")
        self.assertTrue(any("duplicate" in e for e in r["errors"]))

    def test_only_ab_labels(self):
        r = score_blind(gold(), {"ours": [], "contrast": []})
        self.assertEqual(r["verdict"], "invalid")

    def test_load_rows_jsonl_and_cli(self):
        self.assertEqual(len(load_rows('{"qid":"Q01"}\n{"qid":"Q02"}\n')), 2)
        with tempfile.TemporaryDirectory() as td:
            paths = {}
            data = {"gold": gold(),
                    "a": route([("Q01", ["doc1"], [0.9]), ("Q02", ["doc2"], [0.9]),
                                ("Q03", [], [])]),
                    "b": route([("Q01", ["doc1"], [0.9]), ("Q02", ["doc2"], [0.9]),
                                ("Q03", [], [])])}
            for name, rows in data.items():
                p = Path(td) / f"{name}.json"
                p.write_text(json.dumps(rows), encoding="utf-8")
                paths[name] = str(p)
            out = subprocess.run(
                [sys.executable, str(Path(__file__).parent / "blind_score.py"),
                 "--gold", paths["gold"], "--route-a", paths["a"],
                 "--route-b", paths["b"]],
                capture_output=True, text=True)
            self.assertEqual(out.returncode, 0, out.stderr)
            self.assertEqual(json.loads(out.stdout)["verdict"], "pending_unblind")
            bad = subprocess.run(
                [sys.executable, str(Path(__file__).parent / "blind_score.py"),
                 "--gold", paths["gold"], "--route-a", paths["a"],
                 "--route-b", str(Path(td) / "missing.json")],
                capture_output=True, text=True)
            self.assertEqual(bad.returncode, 2)


if __name__ == "__main__":
    unittest.main()
