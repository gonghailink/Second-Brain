#!/usr/bin/env python3
import copy
import unittest

from starve_check import check

SHA = "a" * 40


def entry(rid, created, attempt=1, group="ci-main"):
    return {"run_id": rid, "run_attempt": attempt, "created_at": created,
            "head_branch": "main", "head_sha": SHA, "group": group,
            "status": "queued"}


def receipt(snaps, **kw):
    r = {"checked_at": "2026-12-24T19:41:00+08:00", "workflow": "ci.yml",
         "snapshots": snaps, "synthetic": False, "price": None}
    r.update(kw)
    return r


def healthy():
    return receipt([
        {"observed_at": "2026-12-24T19:00:00+08:00",
         "entries": [entry(1, "2026-12-24T18:55:00+08:00")]},
        {"observed_at": "2026-12-24T19:20:00+08:00",
         "entries": [entry(2, "2026-12-24T19:15:00+08:00")]},
    ], declared_starved_run_ids=[], declared_head_blocked=False,
        declared_snapshot_count=2, declared_span_minutes=20)


class StarveCheckTest(unittest.TestCase):
    def test_healthy_ok(self):
        r = check(healthy())
        self.assertEqual(r["verdict"], "ok")
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])

    def test_persistent_starved(self):
        r = check(receipt([
            {"observed_at": "2026-12-24T16:00:00+08:00",
             "entries": [entry(7, "2026-12-24T15:50:00+08:00")]},
            {"observed_at": "2026-12-24T19:30:00+08:00",
             "entries": [entry(7, "2026-12-24T15:50:00+08:00")]},
        ], declared_starved_run_ids=[7]))
        self.assertEqual(r["verdict"], "starved")
        self.assertEqual(r["starved_run_ids"], [7])

    def test_old_single_observation_pending_not_starved(self):
        r = check(receipt([
            {"observed_at": "2026-12-24T19:00:00+08:00", "entries": []},
            {"observed_at": "2026-12-24T19:30:00+08:00",
             "entries": [entry(8, "2026-12-24T15:00:00+08:00")]},
        ]))
        self.assertEqual(r["verdict"], "pending")
        self.assertEqual(r["starved_run_ids"], [])

    def test_single_snapshot_pending(self):
        r = check(receipt([
            {"observed_at": "2026-12-24T19:00:00+08:00",
             "entries": [entry(1, "2026-12-24T18:55:00+08:00")]},
        ]))
        self.assertEqual(r["verdict"], "pending")

    def test_head_blocked(self):
        snaps = [
            {"observed_at": f"2026-12-24T{h}:00:00+08:00",
             "entries": [entry(3, "2026-12-24T15:55:00+08:00"),
                         entry(4, "2026-12-24T15:58:00+08:00")]}
            for h in (16, 17, 19)]
        snaps[2]["observed_at"] = "2026-12-24T19:30:00+08:00"
        r = check(receipt(snaps, declared_head_blocked=True))
        self.assertTrue(r["head_blocked"])
        self.assertEqual(r["verdict"], "starved")

    def test_head_advances_not_blocked(self):
        r = check(healthy())
        self.assertFalse(r["head_blocked"])

    def test_resurrected_same_attempt_invalid(self):
        e = entry(5, "2026-12-24T18:50:00+08:00")
        r = check(receipt([
            {"observed_at": "2026-12-24T19:00:00+08:00", "entries": [e]},
            {"observed_at": "2026-12-24T19:10:00+08:00", "entries": []},
            {"observed_at": "2026-12-24T19:20:00+08:00",
             "entries": [copy.deepcopy(e)]},
        ]))
        self.assertEqual(r["verdict"], "invalid")

    def test_new_attempt_after_gone_ok(self):
        r = check(receipt([
            {"observed_at": "2026-12-24T19:00:00+08:00",
             "entries": [entry(5, "2026-12-24T18:50:00+08:00", attempt=1)]},
            {"observed_at": "2026-12-24T19:10:00+08:00", "entries": []},
            {"observed_at": "2026-12-24T19:20:00+08:00",
             "entries": [entry(5, "2026-12-24T19:18:00+08:00", attempt=2)]},
        ]))
        self.assertEqual(r["verdict"], "ok")

    def test_snapshots_not_increasing_invalid(self):
        r = healthy()
        r["snapshots"][1]["observed_at"] = "2026-12-24T19:00:00+08:00"
        self.assertEqual(check(r)["verdict"], "invalid")

    def test_declared_mismatch_invalid(self):
        r = healthy()
        r["declared_starved_run_ids"] = [99]
        self.assertEqual(check(r)["verdict"], "invalid")
        r = healthy()
        r["declared_span_minutes"] = 999
        self.assertEqual(check(r)["verdict"], "invalid")

    def test_created_drift_invalid(self):
        r = check(receipt([
            {"observed_at": "2026-12-24T19:00:00+08:00",
             "entries": [entry(6, "2026-12-24T18:50:00+08:00")]},
            {"observed_at": "2026-12-24T19:20:00+08:00",
             "entries": [entry(6, "2026-12-24T18:51:00+08:00")]},
        ]))
        self.assertEqual(r["verdict"], "invalid")

    def test_not_queued_and_bad_sha_invalid(self):
        r = healthy()
        r["snapshots"][0]["entries"][0]["status"] = "in_progress"
        self.assertEqual(check(r)["verdict"], "invalid")
        r = healthy()
        r["snapshots"][0]["entries"][0]["head_sha"] = "ABC"
        self.assertEqual(check(r)["verdict"], "invalid")

    def test_synthetic_credential_price(self):
        r = healthy()
        r["synthetic"] = True
        self.assertEqual(check(r)["verdict"], "synthetic_not_counted")
        r = healthy()
        r["snapshots"][0]["entries"][0]["token"] = "x"
        out = check(r)
        self.assertEqual(out["verdict"], "invalid")
        self.assertNotIn("x", str(out["errors"]))
        r = healthy()
        r["price"] = 1
        self.assertEqual(check(r)["verdict"], "invalid")


if __name__ == "__main__":
    unittest.main()
