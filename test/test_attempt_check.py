import copy
import unittest

from attempt_check import check

SHA = "a" * 40


def att(n, concl="success", day=24, hour=10):
    return {"run_attempt": n, "status": "completed",
            "conclusion": concl, "head_sha": SHA,
            "head_branch": "main",
            "created_at": "2026-12-%02dT%02d:00:00+08:00" % (day, hour),
            "run_started_at": "2026-12-%02dT%02d:01:00+08:00" % (day, hour),
            "updated_at": "2026-12-%02dT%02d:10:00+08:00" % (day, hour)}


def base():
    return {"checked_at": "2026-12-24T19:00:00+08:00",
            "workflow": "ci.yml", "run_id": 123, "head_sha": SHA,
            "attempts": [att(1)], "synthetic": False, "price": None}


class AttemptCheckTest(unittest.TestCase):
    def test_single_success_ok(self):
        r = check(base())
        self.assertEqual(r["verdict"], "attempt_chain_ok")
        self.assertFalse(r["ci_green"])

    def test_red_then_green_flaky_pending(self):
        p = base(); p["attempts"] = [att(1, "failure", hour=10),
                                     att(2, "success", hour=11)]
        r = check(p)
        self.assertEqual(r["verdict"], "pending")
        self.assertTrue(r["flaky"])

    def test_latest_red_failed(self):
        p = base(); p["attempts"] = [att(1, "success", hour=10),
                                     att(2, "failure", hour=11)]
        self.assertEqual(check(p)["verdict"], "failed")

    def test_gap_invalid(self):
        p = base(); p["attempts"] = [att(2)]
        self.assertIn("attempt_sequence_gap", check(p)["errors"])

    def test_duplicate_invalid(self):
        p = base(); p["attempts"] = [att(1), att(1, hour=11)]
        self.assertTrue(any("duplicate" in e for e in check(p)["errors"]))

    def test_overlap_invalid(self):
        p = base(); p["attempts"] = [att(1, "failure", hour=10),
                                     att(2, "success", hour=10)]
        self.assertTrue(any("overlap" in e for e in check(p)["errors"]))

    def test_rerun_while_active_invalid(self):
        p = base(); a = att(1); a["status"] = "in_progress"
        a["conclusion"] = None
        p["attempts"] = [a, att(2, hour=11)]
        self.assertTrue(any("rerun_while" in e
                            for e in check(p)["errors"]))

    def test_latest_active_pending(self):
        p = base(); a = att(1); a["status"] = "queued"
        a["conclusion"] = None; p["attempts"] = [a]
        self.assertEqual(check(p)["verdict"], "pending")

    def test_sha_mismatch(self):
        p = base(); p["attempts"][0]["head_sha"] = "b" * 40
        self.assertTrue(any("sha_mismatch" in e
                            for e in check(p)["errors"]))

    def test_declared_mismatch(self):
        p = base(); p["declared_latest_attempt"] = 2
        self.assertIn("declared_latest_attempt_mismatch",
                      check(p)["errors"])

    def test_credential_rejected_no_echo(self):
        p = base(); p["attempts"][0]["token"] = "x"
        r = check(p)
        self.assertIn("credential_field_present", r["errors"])

    def test_synthetic_not_counted(self):
        p = base(); p["synthetic"] = True
        self.assertEqual(check(p)["verdict"], "synthetic_not_counted")

    def test_price_and_no_tz(self):
        p = base(); p["price"] = 1
        p["checked_at"] = "2026-12-24T19:00:00"
        e = check(p)["errors"]
        self.assertIn("price_not_null", e)
        self.assertIn("checked_at_missing_or_no_tz", e)


if __name__ == "__main__":
    unittest.main()
