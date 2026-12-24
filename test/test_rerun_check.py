import copy
import unittest

from rerun_check import check

SHA = "a" * 40


def receipt(**over):
    r = {"checked_at": "2026-12-24T23:45:00+08:00",
         "workflow": "ci.yml", "max_reruns": 2,
         "entries": [{"run_id": 123, "attempt": 2,
                      "mode": "failed_only", "reason": "infra",
                      "actor_role": "maintainer",
                      "original_conclusion": "failure",
                      "head_sha": SHA, "same_sha": True}],
         "declared_entry_count": 1, "declared_rerun_count": 1,
         "synthetic": False, "price": None}
    r.update(over)
    return r


def entry(**over):
    e = copy.deepcopy(receipt()["entries"][0])
    e.update(over)
    return e


class RerunCheckTest(unittest.TestCase):
    def test_ok(self):
        r = check(receipt())
        self.assertEqual(r["verdict"], "ok")
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])

    def test_empty_pending(self):
        r = check(receipt(entries=[], declared_entry_count=0,
                          declared_rerun_count=0))
        self.assertEqual(r["verdict"], "pending")

    def test_rerun_success_rejected(self):
        r = check(receipt(entries=[entry(original_conclusion="success")]))
        self.assertEqual(r["verdict"], "invalid")

    def test_limit_exceeded(self):
        r = check(receipt(entries=[entry(attempt=4)]))
        self.assertIn("entry[0]_rerun_limit_exceeded", r["errors"])

    def test_read_role_rejected(self):
        r = check(receipt(entries=[entry(actor_role="read")]))
        self.assertEqual(r["verdict"], "invalid")

    def test_sha_changed_rejected(self):
        r = check(receipt(entries=[entry(same_sha=False)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_all_jobs_pending(self):
        r = check(receipt(entries=[entry(mode="all_jobs")]))
        self.assertEqual(r["verdict"], "pending")

    def test_flaky_third_attempt_pending(self):
        entries = [entry(attempt=2, reason="flaky"),
                   entry(attempt=3, reason="flaky")]
        r = check(receipt(entries=entries, declared_entry_count=2,
                          declared_rerun_count=2))
        self.assertEqual(r["verdict"], "pending")

    def test_duplicate_rejected(self):
        r = check(receipt(entries=[entry(), entry()],
                          declared_entry_count=2,
                          declared_rerun_count=2))
        self.assertEqual(r["verdict"], "invalid")

    def test_attempt_gap_rejected(self):
        r = check(receipt(entries=[entry(attempt=3)]))
        self.assertIn("run_123_attempts_not_contiguous", r["errors"])

    def test_attempt_one_not_rerun(self):
        r = check(receipt(entries=[entry(attempt=1)],
                          declared_rerun_count=0))
        self.assertEqual(r["verdict"], "invalid")

    def test_bool_attempt_rejected(self):
        r = check(receipt(entries=[entry(attempt=True)],
                          declared_rerun_count=0))
        self.assertEqual(r["verdict"], "invalid")

    def test_max_reruns_bounds(self):
        for bad in (0, 4, True, "2"):
            self.assertEqual(check(receipt(max_reruns=bad))["verdict"],
                             "invalid")

    def test_declared_mismatch(self):
        r = check(receipt(declared_rerun_count=9))
        self.assertIn("declared_rerun_count_mismatch", r["errors"])

    def test_credential_rejected_no_echo(self):
        r = check(receipt(entries=[entry(rerun_token="x")]))
        self.assertEqual(r["errors"], ["credential_field_rejected"])

    def test_synthetic_and_price_and_green_claims(self):
        self.assertEqual(check(receipt(synthetic=True))["verdict"],
                         "invalid")
        self.assertEqual(check(receipt(price=1))["verdict"], "invalid")
        self.assertEqual(check(receipt(ci_green=True))["verdict"],
                         "invalid")
        self.assertEqual(
            check(receipt(cancel_authorized=True))["verdict"], "invalid")

    def test_bad_sha_and_reason_and_mode(self):
        for over in ({"head_sha": "xyz"}, {"reason": "luck"},
                     {"mode": "everything"},
                     {"original_conclusion": "green"}):
            self.assertEqual(check(receipt(entries=[entry(**over)]))
                             ["verdict"], "invalid")

    def test_cancelled_and_timeout_rerunnable(self):
        for c in ("cancelled", "timed_out"):
            r = check(receipt(entries=[entry(original_conclusion=c)]))
            self.assertEqual(r["verdict"], "ok")


if __name__ == "__main__":
    unittest.main()
