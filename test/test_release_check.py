import copy
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

from release_check import check

HERE = Path(__file__).parent


def run(rid, branch, status="completed", conclusion="success",
        created="2026-12-24T18:00:00+08:00"):
    return {"id": rid, "branch": branch, "status": status,
            "conclusion": conclusion, "created_at": created}


def good():
    return {"checked_at": "2026-12-24T19:41:00+08:00",
            "window_total": 3,
            "runs": [run(1, "main"),
                     run(2, "v2.1", "in_progress", None),
                     run(3, "v2.0")],
            "declared_v_star_ids": [2, 3],
            "synthetic": False, "price": None}


class ReleaseCheckTest(unittest.TestCase):
    def test_sample_protected(self):
        r = check(good())
        self.assertEqual(r["verdict"], "release_protected")
        self.assertTrue(r["release_protected"])
        self.assertEqual(r["v_star_sample"], 2)
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])

    def test_no_sample_pending_not_protected(self):
        d = good()
        d["runs"] = [run(1, "main"), run(2, "feature/x")]
        d["window_total"] = 2
        d.pop("declared_v_star_ids")
        r = check(d)
        self.assertEqual(r["verdict"], "pending")
        self.assertFalse(r["release_protected"])
        self.assertIn("no_v_star_sample_in_window", r["pending"])

    def test_v_star_cancelled_invalid(self):
        d = good()
        d["runs"][2]["conclusion"] = "cancelled"
        r = check(d)
        self.assertEqual(r["verdict"], "invalid")
        self.assertEqual(r["v_star_cancelled"], 1)
        self.assertTrue(any(e.startswith("v_star_cancelled:")
                            for e in r["errors"]))

    def test_version_notes_not_v_star(self):
        d = good()
        d["runs"] = [run(1, "version-notes"), run(2, "V2")]
        d["window_total"] = 2
        d.pop("declared_v_star_ids")
        r = check(d)
        self.assertEqual(r["v_star_sample"], 0)
        self.assertEqual(r["verdict"], "pending")

    def test_installer_not_v_sample_and_cancelled_flagged(self):
        d = good()
        d["runs"] = [run(1, "installer-v1")]
        d["window_total"] = 1
        d.pop("declared_v_star_ids")
        r = check(d)
        self.assertEqual(r["installer_sample"], 1)
        self.assertEqual(r["verdict"], "pending")
        d["runs"][0]["conclusion"] = "cancelled"
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_truncated_window_pending(self):
        d = good()
        d["window_total"] = 20
        r = check(d)
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("window_truncated_sample_only", r["pending"])
        d["window_total"] = 2
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_declared_mismatch(self):
        d = good()
        d["declared_v_star_ids"] = [2]
        self.assertEqual(check(d)["verdict"], "invalid")
        d["declared_v_star_ids"] = [2, 2, 3]
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_status_conclusion_consistency(self):
        d = good()
        d["runs"][2]["conclusion"] = None
        self.assertEqual(check(d)["verdict"], "invalid")
        d = good()
        d["runs"][1]["conclusion"] = "success"
        self.assertEqual(check(d)["verdict"], "invalid")
        d = good()
        d["runs"][2]["conclusion"] = "exploded"
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_duplicate_and_bool_id(self):
        d = good()
        d["runs"].append(run(3, "v3"))
        d["window_total"] = 4
        self.assertEqual(check(d)["verdict"], "invalid")
        d = good()
        d["runs"][0]["id"] = True
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_times(self):
        d = good()
        d.pop("checked_at")
        self.assertEqual(check(d)["verdict"], "pending")
        d = good()
        d["runs"][2]["created_at"] = "2026-12-24T20:00:00+08:00"
        self.assertEqual(check(d)["verdict"], "invalid")
        d = good()
        d["runs"][2]["created_at"] = "2026-12-24T18:00:00"
        self.assertEqual(check(d)["verdict"], "pending")

    def test_synthetic_credential_price(self):
        d = good()
        d["synthetic"] = True
        self.assertEqual(check(d)["verdict"], "synthetic_not_counted")
        d = good()
        d["runs"][0]["token"] = "x"
        r = check(d)
        self.assertEqual(r["verdict"], "invalid")
        self.assertNotIn("x", json.dumps(r["errors"]))
        d = good()
        d["price"] = 9
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_cli_exit_codes(self):
        dry = subprocess.run([sys.executable, str(HERE / "release_check.py")],
                             capture_output=True, text=True)
        self.assertEqual(dry.returncode, 0)
        self.assertIn("dry-run-no-network", dry.stdout)
        with tempfile.TemporaryDirectory() as td:
            p = Path(td) / "r.json"
            p.write_text(json.dumps(good()))
            ok = subprocess.run(
                [sys.executable, str(HERE / "release_check.py"), str(p)],
                capture_output=True, text=True)
            self.assertEqual(ok.returncode, 0)
            d = copy.deepcopy(good())
            d["runs"] = [run(1, "main")]
            d["window_total"] = 1
            d.pop("declared_v_star_ids")
            p.write_text(json.dumps(d))
            pend = subprocess.run(
                [sys.executable, str(HERE / "release_check.py"), str(p)],
                capture_output=True, text=True)
            self.assertEqual(pend.returncode, 1)
            bad = subprocess.run(
                [sys.executable, str(HERE / "release_check.py"),
                 str(Path(td) / "nope.json")],
                capture_output=True, text=True)
            self.assertEqual(bad.returncode, 2)


if __name__ == "__main__":
    unittest.main()
