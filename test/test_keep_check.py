import copy
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from keep_check import check

GOOD = {
    "checked_at": "2026-12-24T19:41:00+08:00",
    "latest_main_id": 900,
    "queued_ids": [900, 901, 902, 903, 904],
    "keep_latest_main": 900,
    "keep_v_star_ids": [901],
    "all_v_star_ids": [901],
    "keep_other": [{"id": 902, "reason": "release train",
                    "recheck_at": "2026-12-25T19:41:00+08:00"}],
    "candidate_ids": [903, 904],
    "previous_keep_ids": [900, 901, 902],
    "released": [],
    "declared_keep_count": 3,
    "synthetic": False,
    "price": None,
}


def variant(**kw):
    r = copy.deepcopy(GOOD)
    r.update(kw)
    return r


class KeepCheckTest(unittest.TestCase):
    def test_good_ready(self):
        out = check(copy.deepcopy(GOOD))
        self.assertEqual(out["verdict"], "keep_ready")
        self.assertTrue(out["keep_ready"])
        self.assertEqual(out["keep_count"], 3)
        self.assertFalse(out["ci_green"])
        self.assertFalse(out["cancel_authorized"])
        self.assertIsNone(out["price"])

    def test_latest_main_exactly_one(self):
        self.assertEqual(check(variant(keep_latest_main=[900, 903]))["verdict"], "invalid")
        self.assertEqual(check(variant(keep_latest_main=903))["verdict"], "invalid")
        out = check(variant(latest_main_id=None))
        self.assertEqual(out["verdict"], "pending")

    def test_v_star_fully_kept(self):
        out = check(variant(all_v_star_ids=[901, 904]))
        self.assertEqual(out["verdict"], "invalid")
        self.assertIn("v_star_not_fully_kept", out["errors"])

    def test_keep_other_reason_and_recheck(self):
        bad = variant(keep_other=[{"id": 902, "reason": " ",
                                   "recheck_at": "2026-12-25T00:00:00+08:00"}])
        self.assertEqual(check(bad)["verdict"], "invalid")
        expired = variant(keep_other=[{"id": 902, "reason": "x",
                                       "recheck_at": "2026-12-24T19:41:00+08:00"}])
        self.assertEqual(check(expired)["verdict"], "invalid")
        missing = variant(keep_other=[{"id": 902, "reason": "x"}])
        self.assertEqual(check(missing)["verdict"], "pending")

    def test_keep_candidate_overlap_and_not_queued(self):
        self.assertEqual(check(variant(candidate_ids=[902]))["verdict"], "invalid")
        self.assertEqual(check(variant(keep_v_star_ids=[901, 999],
                                       all_v_star_ids=[901, 999]))["verdict"], "invalid")

    def test_groups_overlap_and_declared_count(self):
        self.assertEqual(check(variant(keep_v_star_ids=[900],
                                       all_v_star_ids=[900]))["verdict"], "invalid")
        self.assertEqual(check(variant(declared_keep_count=4))["verdict"], "invalid")

    def test_silent_drop_previous_keep(self):
        out = check(variant(previous_keep_ids=[900, 901, 902, 904]))
        self.assertEqual(out["verdict"], "invalid")
        self.assertTrue(any(e.startswith("previous_keep_silently_dropped")
                            for e in out["errors"]))

    def test_released_with_reason_ok(self):
        out = check(variant(previous_keep_ids=[900, 901, 902, 904],
                            released=[{"id": 904, "reason": "superseded"}],
                            candidate_ids=[903]))
        self.assertEqual(out["verdict"], "keep_ready")

    def test_released_reason_and_still_kept(self):
        self.assertEqual(check(variant(released=[{"id": 904, "reason": ""}]))["verdict"], "invalid")
        self.assertEqual(check(variant(released=[{"id": 902, "reason": "x"}]))["verdict"], "invalid")

    def test_previous_keep_no_longer_queued_ok(self):
        out = check(variant(previous_keep_ids=[900, 901, 902, 800]))
        self.assertEqual(out["verdict"], "keep_ready")

    def test_synthetic_credential_price(self):
        self.assertEqual(check(variant(synthetic=True))["verdict"],
                         "synthetic_not_counted")
        out = check(variant(token="should-not-echo"))
        self.assertEqual(out["verdict"], "invalid")
        self.assertNotIn("should-not-echo", json.dumps(out))
        self.assertEqual(check(variant(price=1))["verdict"], "invalid")

    def test_cli_exit_codes(self):
        here = Path(__file__).parent / "keep_check.py"
        dry = subprocess.run([sys.executable, str(here)],
                             capture_output=True, text=True)
        self.assertEqual(dry.returncode, 0)
        self.assertIn("dry-run-no-network", dry.stdout)
        with tempfile.TemporaryDirectory() as td:
            good = Path(td) / "good.json"
            good.write_text(json.dumps(GOOD))
            self.assertEqual(subprocess.run(
                [sys.executable, str(here), str(good)],
                capture_output=True, text=True).returncode, 0)
            bad = Path(td) / "bad.json"
            bad.write_text(json.dumps(variant(synthetic=True)))
            self.assertEqual(subprocess.run(
                [sys.executable, str(here), str(bad)],
                capture_output=True, text=True).returncode, 1)
            self.assertEqual(subprocess.run(
                [sys.executable, str(here), str(Path(td) / "nope.json")],
                capture_output=True, text=True).returncode, 2)


if __name__ == "__main__":
    unittest.main()
