#!/usr/bin/env python3
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from backups_check import check_backups_board
from test_owner_check import registry, stage


def board(reg=None, **over):
    rec = {
        "item": "semantic_contrast100", "price": None,
        "as_of": "2026-12-24T21:44:00+08:00",
        "registry": reg if reg is not None else registry(),
        "declared": {
            "total": 9, "with_backup": 9, "without_backup": [],
            "by_backup": {"liudi-seat": 1, "deeprhys-chair": 1,
                          "55b-backup": 4, "sentinel": 3},
            "backup_stages": {
                "liudi-seat": ["not_started"],
                "deeprhys-chair": ["collecting"],
                "55b-backup": ["sealed", "scoring", "judged",
                               "unblinded"],
                "sentinel": ["passed", "accepted", "closed"],
            },
            "overloaded": [], "conflicts": [], "complete": True,
            "current_stage": "not_started",
            "current_backup": "liudi-seat",
        },
    }
    rec.update(over)
    return rec


class BackupsBoardTest(unittest.TestCase):
    def test_valid_board(self):
        r = check_backups_board(board())
        self.assertEqual(r["verdict"], "backups_board_valid",
                         r["errors"])
        self.assertTrue(r["derived"]["complete"])
        self.assertFalse(r["flips_true_number"])
        self.assertEqual(r["true_number"], "0/68")

    def test_absent_board_honest(self):
        self.assertEqual(check_backups_board(None)["verdict"],
                         "no_backups_board")
        self.assertEqual(check_backups_board({})["verdict"],
                         "no_backups_board")

    def test_synthetic_never_counts(self):
        self.assertEqual(
            check_backups_board(board(synthetic=True))["verdict"],
            "synthetic_not_counted")
        reg = registry()
        reg["synthetic"] = True
        self.assertEqual(
            check_backups_board(board(reg))["verdict"],
            "synthetic_not_counted")

    def test_vacant_stage_without_backup_honest(self):
        reg = registry()
        asn = stage(reg, "passed")
        asn["status"] = "vacant"
        asn["owner_seat"] = None
        asn["acknowledged_at"] = None
        asn["acknowledged_by"] = None
        reg["declared_active_count"] = 8
        reg["declared_vacant_count"] = 1
        rec = board(reg)
        rec["declared"].update(
            with_backup=8, without_backup=["passed"],
            complete=False,
            by_backup={"liudi-seat": 1, "deeprhys-chair": 1,
                       "55b-backup": 4, "sentinel": 2},
            backup_stages={
                "liudi-seat": ["not_started"],
                "deeprhys-chair": ["collecting"],
                "55b-backup": ["sealed", "scoring", "judged",
                               "unblinded"],
                "sentinel": ["accepted", "closed"],
            })
        r = check_backups_board(rec)
        self.assertEqual(r["verdict"], "backups_board_valid",
                         r["errors"])
        rec["declared"]["complete"] = True
        r = check_backups_board(rec)
        self.assertEqual(r["verdict"], "invalid")
        self.assertTrue(any("complete=true" in e
                            for e in r["errors"]))

    def test_hidden_backup_bucket_rejected(self):
        rec = board()
        del rec["declared"]["by_backup"]["sentinel"]
        r = check_backups_board(rec)
        self.assertEqual(r["verdict"], "invalid")
        self.assertTrue(any("by_backup" in e
                            for e in r["errors"]))

    def test_stage_list_and_current_drift_rejected(self):
        rec = board()
        rec["declared"]["backup_stages"]["sentinel"] = ["passed"]
        rec["declared"]["current_backup"] = "sentinel"
        r = check_backups_board(rec)
        self.assertEqual(r["verdict"], "invalid")
        self.assertTrue(any("backup_stages" in e
                            for e in r["errors"]))
        self.assertTrue(any("current_backup" in e
                            for e in r["errors"]))

    def test_scoring_backup_conflict_named(self):
        reg = registry()
        stage(reg, "scoring")["backup_seat"] = "liudi-seat"
        rec = board(reg)
        rec["declared"].update(
            complete=False,
            by_backup={"liudi-seat": 2, "deeprhys-chair": 1,
                       "55b-backup": 3, "sentinel": 3},
            backup_stages={
                "liudi-seat": ["not_started", "scoring"],
                "deeprhys-chair": ["collecting"],
                "55b-backup": ["sealed", "judged",
                               "unblinded"],
                "sentinel": ["passed", "accepted", "closed"],
            },
            conflicts=["scoring backup liudi-seat is "
                       "collector/judge "
                       "(scoring independence)"])
        r = check_backups_board(rec)
        self.assertEqual(r["verdict"], "backups_board_valid",
                         r["errors"])
        rec["declared"]["conflicts"] = []
        rec["declared"]["complete"] = True
        self.assertEqual(check_backups_board(rec)["verdict"],
                         "invalid")

    def test_overloaded_backup_seat_named(self):
        reg = registry()
        stage(reg, "passed")["backup_seat"] = "55b-backup"
        rec = board(reg)
        rec["declared"].update(
            overloaded=["55b-backup"],
            by_backup={"liudi-seat": 1, "deeprhys-chair": 1,
                       "55b-backup": 5, "sentinel": 2},
            backup_stages={
                "liudi-seat": ["not_started"],
                "deeprhys-chair": ["collecting"],
                "55b-backup": ["sealed", "scoring", "judged",
                               "unblinded", "passed"],
                "sentinel": ["accepted", "closed"],
            })
        r = check_backups_board(rec)
        self.assertEqual(r["verdict"], "backups_board_valid",
                         r["errors"])
        rec["declared"]["overloaded"] = []
        self.assertEqual(check_backups_board(rec)["verdict"],
                         "invalid")

    def test_pending_owner_not_complete(self):
        reg = registry()
        asn = stage(reg, "scoring")
        asn["status"] = "pending_ack"
        asn["acknowledged_at"] = None
        asn["acknowledged_by"] = None
        reg["declared_active_count"] = 8
        r = check_backups_board(board(reg))
        self.assertEqual(r["verdict"], "invalid")
        self.assertTrue(any("complete" in e
                            for e in r["errors"]))
        rec = board(reg)
        rec["declared"]["complete"] = False
        self.assertEqual(check_backups_board(rec)["verdict"],
                         "backups_board_valid")

    def test_as_of_required_with_timezone(self):
        rec = board()
        del rec["as_of"]
        self.assertEqual(check_backups_board(rec)["verdict"],
                         "invalid")
        rec = board(as_of="2026-12-24T21:44:00")
        self.assertEqual(check_backups_board(rec)["verdict"],
                         "invalid")

    def test_declared_keys_exact(self):
        rec = board()
        del rec["declared"]["conflicts"]
        rec["declared"]["extra"] = 1
        r = check_backups_board(rec)
        self.assertEqual(r["verdict"], "invalid")
        self.assertTrue(any("missing keys" in e
                            for e in r["errors"]))
        self.assertTrue(any("unknown keys" in e
                            for e in r["errors"]))

    def test_invalid_registry_surfaces(self):
        reg = registry()
        stage(reg, "sealed")["backup_seat"] = "sentinel"
        r = check_backups_board(board(reg))
        self.assertEqual(r["verdict"], "invalid")
        self.assertTrue(any(e.startswith("registry:")
                            for e in r["errors"]))

    def test_absent_registry_not_summarised(self):
        rec = board()
        rec["registry"] = {"assignments": []}
        r = check_backups_board(rec)
        self.assertEqual(r["verdict"], "invalid")
        self.assertTrue(any("no_owner_record" in e
                            for e in r["errors"]))

    def test_forbidden_and_price_and_flip_rejected(self):
        rec = board()
        rec["declared"]["token"] = "x"
        self.assertEqual(check_backups_board(rec)["verdict"],
                         "invalid")
        self.assertEqual(
            check_backups_board(board(price=1))["verdict"],
            "invalid")
        self.assertEqual(
            check_backups_board(
                board(flips_true_number=True))["verdict"],
            "invalid")

    def test_cli_dry_run_and_file(self):
        here = Path(__file__).parent
        out = subprocess.run(
            [sys.executable, "-B", str(here / "backups_check.py")],
            capture_output=True, text=True)
        self.assertEqual(out.returncode, 1)
        self.assertIn("no_backups_board", out.stdout)
        with tempfile.TemporaryDirectory() as td:
            path = Path(td) / "board.json"
            path.write_text(json.dumps(board()),
                            encoding="utf-8")
            out = subprocess.run(
                [sys.executable, "-B",
                 str(here / "backups_check.py"), str(path)],
                capture_output=True, text=True)
            self.assertEqual(out.returncode, 0, out.stdout)
            self.assertIn("backups_board_valid", out.stdout)
            path.write_text("{broken", encoding="utf-8")
            out = subprocess.run(
                [sys.executable, "-B",
                 str(here / "backups_check.py"), str(path)],
                capture_output=True, text=True)
            self.assertEqual(out.returncode, 2)


if __name__ == "__main__":
    unittest.main()
