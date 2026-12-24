import copy
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import queue_check as qc

SHA1, SHA2, SHA3 = "a" * 40, "b" * 40, "c" * 40


def entry(run_id, pos, created, sha=SHA1, branch="main",
          group="ci-main", status="queued", attempt=1):
    return {"run_id": run_id, "position": pos, "created_at": created,
            "head_branch": branch, "head_sha": sha, "group": group,
            "status": status, "run_attempt": attempt}


def receipt(entries=None, **kw):
    if entries is None:
        entries = [
            entry(101, 1, "2026-12-24T19:00:00+08:00", SHA1),
            entry(102, 2, "2026-12-24T19:10:00+08:00", SHA2),
            entry(103, 3, "2026-12-24T19:20:00+08:00", SHA3,
                  branch="feat", group="ci-feat"),
        ]
    r = {"checked_at": "2026-12-24T19:26:00+08:00",
         "workflow": "ci.yml", "total_count": len(entries),
         "truncated": False, "entries": entries,
         "declared_total": len(entries), "declared_head_run_id": 101,
         "declared_oldest_minutes": 26, "declared_group_count": 2,
         "synthetic": False, "price": None}
    r.update(kw)
    return r


class QueueCheckTest(unittest.TestCase):
    def test_ok_snapshot(self):
        r = qc.check(receipt())
        self.assertEqual(r["verdict"], "ok")
        self.assertEqual(r["head_run_id"], 101)
        self.assertEqual(r["oldest_minutes"], 26)
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])

    def test_empty_queue_ok(self):
        r = qc.check(receipt([], declared_head_run_id=None,
                             declared_oldest_minutes=None,
                             declared_group_count=0))
        self.assertEqual(r["verdict"], "ok")
        self.assertIsNone(r["head_run_id"])

    def test_position_gap_and_order(self):
        e = [entry(101, 1, "2026-12-24T19:00:00+08:00", SHA1),
             entry(102, 3, "2026-12-24T19:10:00+08:00", SHA2)]
        r = qc.check(receipt(e, declared_group_count=1))
        self.assertEqual(r["verdict"], "invalid")
        self.assertIn("positions_not_1_to_n_continuous", r["errors"])

    def test_fifo_overtake_same_group(self):
        e = [entry(102, 1, "2026-12-24T19:10:00+08:00", SHA2),
             entry(101, 2, "2026-12-24T19:00:00+08:00", SHA1)]
        r = qc.check(receipt(e, declared_head_run_id=102,
                             declared_group_count=1))
        self.assertEqual(r["verdict"], "invalid")
        self.assertEqual(len(r["overtakes"]), 1)

    def test_cross_group_order_free(self):
        e = [entry(102, 1, "2026-12-24T19:10:00+08:00", SHA2,
                   group="ci-a"),
             entry(101, 2, "2026-12-24T19:00:00+08:00", SHA1,
                   group="ci-b")]
        r = qc.check(receipt(e, declared_head_run_id=102))
        self.assertEqual(r["verdict"], "ok")

    def test_non_queued_states_rejected(self):
        for status in ("in_progress", "completed", "bogus"):
            e = [entry(101, 1, "2026-12-24T19:00:00+08:00", SHA1,
                       status=status)]
            r = qc.check(receipt(e, declared_group_count=1))
            self.assertEqual(r["verdict"], "invalid", status)

    def test_duplicate_run_and_sha(self):
        e = [entry(101, 1, "2026-12-24T19:00:00+08:00", SHA1),
             entry(101, 2, "2026-12-24T19:10:00+08:00", SHA1)]
        r = qc.check(receipt(e, declared_group_count=1))
        self.assertEqual(r["verdict"], "invalid")
        # 同 sha+branch 靠 attempt 区分则放行
        e[1] = entry(102, 2, "2026-12-24T19:10:00+08:00", SHA1,
                     attempt=2)
        r = qc.check(receipt(e, declared_group_count=1))
        self.assertEqual(r["verdict"], "ok")

    def test_truncation_honesty(self):
        r = qc.check(receipt(total_count=809, truncated=True))
        self.assertEqual(r["verdict"], "pending")
        r = qc.check(receipt(total_count=809, truncated=False))
        self.assertEqual(r["verdict"], "invalid")
        r = qc.check(receipt(total_count=2, truncated=False))
        self.assertEqual(r["verdict"], "invalid")

    def test_starved_and_waiting(self):
        e = [entry(101, 1, "2026-12-24T15:00:00+08:00", SHA1)]
        r = qc.check(receipt(e, declared_group_count=1,
                             declared_oldest_minutes=266))
        self.assertEqual(r["verdict"], "starved")
        e = [entry(101, 1, "2026-12-24T18:00:00+08:00", SHA1)]
        r = qc.check(receipt(e, declared_group_count=1,
                             declared_oldest_minutes=86))
        self.assertEqual(r["verdict"], "pending")

    def test_declared_mismatch(self):
        for kw in ({"declared_total": 9},
                   {"declared_head_run_id": 999},
                   {"declared_group_count": 9},
                   {"declared_oldest_minutes": 999}):
            r = qc.check(receipt(**kw))
            self.assertEqual(r["verdict"], "invalid", kw)

    def test_time_and_sha_rules(self):
        e = [entry(101, 1, "2026-12-24T19:00:00", SHA1)]  # 无时区
        self.assertEqual(qc.check(receipt(
            e, declared_group_count=1))["verdict"], "invalid")
        e = [entry(101, 1, "2026-12-24T20:00:00+08:00", SHA1)]  # 未来
        self.assertEqual(qc.check(receipt(
            e, declared_group_count=1,
            declared_oldest_minutes=None))["verdict"], "invalid")
        e = [entry(101, 1, "2026-12-24T19:00:00+08:00", "ABC123")]
        self.assertEqual(qc.check(receipt(
            e, declared_group_count=1))["verdict"], "invalid")

    def test_synthetic_credential_price(self):
        self.assertEqual(qc.check(receipt(synthetic=True))["verdict"],
                         "synthetic_not_counted")
        bad = receipt()
        bad["entries"][0]["token"] = "x"
        r = qc.check(bad)
        self.assertEqual(r["verdict"], "invalid")
        self.assertNotIn("x", json.dumps(r["errors"]))
        self.assertEqual(qc.check(receipt(price=1))["verdict"],
                         "invalid")

    def test_claims_and_missing_fields_rejected(self):
        for kw in ({"ci_green": True}, {"cancel_authorized": True},
                   {"workflow": None}, {"declared_total": True},
                   {"declared_head_run_id": True}):
            self.assertEqual(qc.check(receipt(**kw))["verdict"],
                             "invalid", kw)
        e = [entry(101, 1, "2026-12-24T19:00:00+08:00", SHA1)]
        del e[0]["head_sha"]
        self.assertEqual(qc.check(receipt(
            e, declared_group_count=1))["verdict"], "invalid")
        e = [entry(101, 1, "2026-12-24T19:00:00+08:00", SHA1,
                   group="  ")]
        self.assertEqual(qc.check(receipt(
            e, declared_group_count=1))["verdict"], "invalid")
        # group 缺省仍走全局组放行
        e = [entry(101, 1, "2026-12-24T19:00:00+08:00", SHA1)]
        del e[0]["group"]
        self.assertEqual(qc.check(receipt(
            e, declared_group_count=1))["verdict"], "ok")

    def test_cli_exit_codes(self):
        here = Path(__file__).parent
        out = subprocess.run([sys.executable, str(here / "queue_check.py")],
                             capture_output=True, text=True)
        self.assertEqual(out.returncode, 0)
        self.assertIn("dry-run-no-network", out.stdout)
        with tempfile.TemporaryDirectory() as d:
            p = Path(d) / "q.json"
            p.write_text(json.dumps(receipt()))
            out = subprocess.run(
                [sys.executable, str(here / "queue_check.py"),
                 "--fixture", str(p)], capture_output=True, text=True)
            self.assertEqual(out.returncode, 0)
            p.write_text("{bad")
            out = subprocess.run(
                [sys.executable, str(here / "queue_check.py"),
                 "--fixture", str(p)], capture_output=True, text=True)
            self.assertEqual(out.returncode, 2)


if __name__ == "__main__":
    unittest.main()
