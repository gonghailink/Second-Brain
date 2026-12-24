#!/usr/bin/env python3
import copy
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from blockers_check import check_blockers_board


def blocker(**over):
    blk = {
        "blocker_id": "semantic-blocker-1",
        "title": "Exa 钥匙保留域未批",
        "category": "credential",
        "owner_seat": "user-helmsman",
        "blocks_stage": "collecting",
        "severity": "critical",
        "status": "open",
        "opened_at": "2026-12-24T17:06:00+08:00",
        "depends_on": [],
    }
    blk.update(over)
    return blk


def board(**over):
    rec = {
        "item": "semantic_contrast100",
        "price": None,
        "as_of": "2026-12-24T21:36:00+08:00",
        "blockers": [
            blocker(),
            blocker(blocker_id="semantic-blocker-2",
                    title="采集未批",
                    category="collection_approval",
                    owner_seat="deeprhys-chair",
                    severity="high",
                    depends_on=["semantic-blocker-1"]),
        ],
        "declared": {
            "total": 2, "open": 2, "resolved": 0, "waived": 0,
            "critical_open": 1, "blocked": True,
            "earliest_blocked_stage": "collecting",
            "by_stage_open": {"collecting": 2},
            "by_owner_open": {"deeprhys-chair": 1,
                              "user-helmsman": 1},
            "by_category_open": {"collection_approval": 1,
                                 "credential": 1},
            "stale_open_ids": [],
        },
    }
    rec.update(over)
    return rec


class BlockersBoardTest(unittest.TestCase):
    def test_valid_board(self):
        r = check_blockers_board(board())
        self.assertEqual(r["verdict"], "blockers_board_valid",
                         r["errors"])
        self.assertEqual(r["derived"]["open"], 2)
        self.assertFalse(r["flips_true_number"])
        self.assertEqual(r["true_number"], "0/68")
        self.assertIsNone(r["price"])

    def test_absent_empty_no_board(self):
        self.assertEqual(check_blockers_board(None)["verdict"],
                         "no_blockers_board")
        self.assertEqual(check_blockers_board({})["verdict"],
                         "no_blockers_board")
        rec = board(blockers=[])
        self.assertEqual(check_blockers_board(rec)["verdict"],
                         "no_blockers_board")

    def test_synthetic_never_counts(self):
        rec = board()
        rec["synthetic"] = True
        self.assertEqual(check_blockers_board(rec)["verdict"],
                         "synthetic_not_counted")

    def test_blocked_false_while_open_rejected(self):
        rec = board()
        rec["declared"]["blocked"] = False
        r = check_blockers_board(rec)
        self.assertEqual(r["verdict"], "invalid")
        self.assertTrue(any("blocked" in e
                            for e in r["errors"]))

    def test_hidden_bucket_rejected(self):
        rec = board()
        rec["declared"]["by_owner_open"] = {"deeprhys-chair": 1}
        self.assertEqual(check_blockers_board(rec)["verdict"],
                         "invalid")

    def test_count_drift_rejected(self):
        rec = board()
        rec["declared"]["critical_open"] = 0
        self.assertEqual(check_blockers_board(rec)["verdict"],
                         "invalid")

    def test_earliest_stage_drift_rejected(self):
        rec = board()
        rec["declared"]["earliest_blocked_stage"] = "sealed"
        self.assertEqual(check_blockers_board(rec)["verdict"],
                         "invalid")

    def test_missing_declared_key_rejected(self):
        rec = board()
        del rec["declared"]["waived"]
        self.assertEqual(check_blockers_board(rec)["verdict"],
                         "invalid")

    def test_unknown_declared_key_rejected(self):
        rec = board()
        rec["declared"]["percent_done"] = 50
        self.assertEqual(check_blockers_board(rec)["verdict"],
                         "invalid")

    def test_as_of_required(self):
        rec = board()
        del rec["as_of"]
        self.assertEqual(check_blockers_board(rec)["verdict"],
                         "invalid")

    def test_registry_invalid_propagates(self):
        rec = board()
        rec["blockers"][0]["owner_seat"] = "deeprhys-chair"
        rec["declared"]["by_owner_open"] = {"deeprhys-chair": 2}
        r = check_blockers_board(rec)
        self.assertEqual(r["verdict"], "invalid")
        self.assertTrue(any(e.startswith("registry:")
                            for e in r["errors"]))

    def test_stale_open_must_be_declared(self):
        rec = board(as_of="2027-03-01T00:00:00+08:00")
        r = check_blockers_board(rec)
        self.assertEqual(r["verdict"], "invalid")
        rec["declared"]["stale_open_ids"] = [
            "semantic-blocker-2", "semantic-blocker-1"]
        r = check_blockers_board(rec)
        self.assertEqual(r["verdict"], "blockers_board_valid",
                         r["errors"])

    def test_credential_field_rejected_not_echoed(self):
        rec = board()
        rec["declared"]["api_key"] = "should-not-echo"
        r = check_blockers_board(rec)
        self.assertEqual(r["verdict"], "invalid")
        self.assertNotIn("should-not-echo", json.dumps(r))

    def test_price_and_flip_claim_rejected(self):
        rec = board(price=10)
        self.assertEqual(check_blockers_board(rec)["verdict"],
                         "invalid")
        rec = board()
        rec["flips_true_number"] = True
        self.assertEqual(check_blockers_board(rec)["verdict"],
                         "invalid")

    def test_cli_no_arg_and_file(self):
        here = Path(__file__).parent
        p = subprocess.run(
            [sys.executable, "-B", str(here / "blockers_check.py")],
            capture_output=True, text=True)
        self.assertEqual(p.returncode, 1)
        self.assertIn("no_blockers_board", p.stdout)
        with tempfile.TemporaryDirectory() as td:
            f = Path(td) / "board.json"
            f.write_text(json.dumps(board()), encoding="utf-8")
            p = subprocess.run(
                [sys.executable, "-B",
                 str(here / "blockers_check.py"), str(f)],
                capture_output=True, text=True)
            self.assertEqual(p.returncode, 0, p.stdout)
            self.assertIn("blockers_board_valid", p.stdout)


if __name__ == "__main__":
    unittest.main()
