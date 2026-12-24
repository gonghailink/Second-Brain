#!/usr/bin/env python3
import json
import subprocess
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from dual_ledger import check, classify, infer_kind, load_items, parse_time

T = "2026-12-24T17:00:00+08:00"


def item(seat, kind=None, paths=None, commit="abc", when=T, **kw):
    d = {"seat": seat, "paths": paths or [], "commit": commit,
         "timestamp": when, "title": "x"}
    if kind:
        d["kind"] = kind
    d.update(kw)
    return d


class TestDualLedger(unittest.TestCase):
    def test_both_first_pass(self):
        r = check([item("commander", "code", ["src/a.ts"], "c1"),
                   item("liudi", "test", ["test/a.py"], "c2")])
        self.assertEqual(r["verdict"], "PASS")
        self.assertIsNone(r["seats"]["commander"]["token_delta"])

    def test_evidence_dir_never_first(self):
        seat, first, reason = classify(
            item("commander", "code", ["docs/evidence/x/a.py"]))
        self.assertFalse(first)
        self.assertEqual(reason, "evidence_dir_not_first")

    def test_mixed_commit_counts(self):
        _, first, _ = classify(item(
            "commander", "code",
            ["docs/evidence/NOTE.md", "public/css/holo.css"]))
        self.assertTrue(first)

    def test_letter_and_local_not_first(self):
        r = check([item("commander", "letter", ["mesh/events/a.json"], "c1"),
                   item("liudi", "code", ["src/a.ts"], None)])
        self.assertEqual(r["verdict"], "DOUBLE_IDLE")

    def test_kind_inferred_from_paths(self):
        self.assertEqual(infer_kind(["mesh/events/CMD1.json"]), "letter")
        self.assertEqual(infer_kind(["test/test_a.py"]), "test")
        self.assertEqual(infer_kind(["public/img/a.png"]), "screenshot")
        self.assertEqual(infer_kind(["scripts/a.py"]), "code")
        r = check([item("commander", paths=["scripts/a.py"], commit="c1"),
                   item("liudi", paths=["src/b.js"], commit="c2")])
        self.assertEqual(r["verdict"], "PASS")

    def test_window_half_open(self):
        start, end = parse_time("2026-12-24T16:00:00+08:00"), \
            parse_time("2026-12-24T18:00:00+08:00")
        r = check([item("commander", "code", ["src/a.ts"], "c1",
                        "2026-12-24T16:00:00+08:00"),
                   item("liudi", "code", ["src/b.ts"], "c2",
                        "2026-12-24T18:00:00+08:00")], start, end)
        self.assertEqual(r["verdict"], "IDLE:liudi")
        self.assertEqual(r["details"][1]["reason"], "outside_window")

    def test_no_timestamp_in_window_rejected(self):
        start = parse_time("2026-12-24T16:00:00+08:00")
        row = item("commander", "code", ["src/a.ts"], "c1")
        del row["timestamp"]
        r = check([row], start=start)
        self.assertEqual(r["details"][0]["reason"], "no_timestamp_in_window")

    def test_duplicate_commit_counts_once(self):
        row = item("commander", "code", ["src/a.ts"], "same")
        r = check([row, dict(row),
                   item("liudi", "code", ["src/b.ts"], "c2")])
        self.assertEqual(r["seats"]["commander"]["first_class"], 1)
        self.assertEqual(r["rejected"], 1)

    def test_token_recorded_not_judged_bool_rejected(self):
        r = check([item("commander", "code", ["src/a.ts"], "c1",
                        token_delta=100),
                   item("commander", "code", ["src/b.ts"], "c2",
                        token_delta=True),
                   item("liudi", "code", ["src/c.ts"], "c3")])
        self.assertEqual(r["seats"]["commander"]["token_delta"], 100)
        self.assertEqual(r["verdict"], "PASS")

    def test_credential_field_and_unknown_seat_rejected(self):
        r = check([item("commander", "code", ["src/a.ts"], "c1",
                        api_key="x"),
                   item("nobody", "code", ["src/b.ts"], "c2")])
        self.assertEqual(r["rejected"], 2)
        self.assertEqual(r["verdict"], "DOUBLE_IDLE")

    def test_load_items_forms(self):
        self.assertEqual(len(load_items('{"items":[1,2]}')), 2)
        self.assertEqual(len(load_items('{"a":1}\n{"b":2}')), 2)
        self.assertEqual(load_items(""), [])

    def test_cli_exit_codes(self):
        here = Path(__file__).parent
        payload = json.dumps([item("commander", "code", ["src/a.ts"], "c1")])
        p = subprocess.run([sys.executable, str(here / "dual_ledger.py")],
                           input=payload, capture_output=True, text=True)
        self.assertEqual(p.returncode, 1)
        self.assertEqual(json.loads(p.stdout)["verdict"], "IDLE:liudi")
        p = subprocess.run([sys.executable, str(here / "dual_ledger.py")],
                           input="{bad", capture_output=True, text=True)
        self.assertEqual(p.returncode, 3)


if __name__ == "__main__":
    unittest.main()
