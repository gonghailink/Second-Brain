#!/usr/bin/env python3
import copy
import hashlib
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from blocker_check import check_blockers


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


def registry(blockers=None, **over):
    if blockers is None:
        blockers = [blocker(), blocker(
            blocker_id="semantic-blocker-2",
            title="采集未批",
            category="collection_approval",
            owner_seat="deeprhys-chair",
            severity="high",
            depends_on=["semantic-blocker-1"])]
    rec = {"item": "semantic_contrast100", "price": None,
           "blockers": blockers,
           "declared_open_count": 2,
           "declared_resolved_count": 0,
           "declared_critical_open": 1}
    rec.update(over)
    return rec


class BlockerCheckTest(unittest.TestCase):
    def test_valid_open_registry(self):
        r = check_blockers(
            registry(), as_of="2026-12-24T19:40:00+08:00")
        self.assertEqual(r["verdict"], "blockers_valid",
                         r["errors"])
        self.assertTrue(r["blocked"])
        self.assertEqual(r["open"], 2)
        self.assertEqual(r["critical_open"], 1)
        self.assertFalse(r["flips_true_number"])
        self.assertEqual(r["true_number"], "0/68")

    def test_absent_and_empty_are_no_record(self):
        self.assertEqual(check_blockers(None)["verdict"],
                         "no_blocker_record")
        self.assertEqual(check_blockers({})["verdict"],
                         "no_blocker_record")
        self.assertEqual(
            check_blockers({"blockers": []})["verdict"],
            "no_blocker_record")

    def test_synthetic_never_counts(self):
        rec = registry()
        rec["synthetic"] = True
        self.assertEqual(check_blockers(rec)["verdict"],
                         "synthetic_not_counted")

    def test_reserved_blocker_owner_must_be_helmsman(self):
        rec = registry([blocker(owner_seat="deeprhys-chair")],
                       declared_open_count=1,
                       declared_critical_open=1)
        r = check_blockers(rec)
        self.assertEqual(r["verdict"], "invalid")
        self.assertTrue(any("user-helmsman" in e
                            for e in r["errors"]))

    def test_duplicate_id_and_title_rejected(self):
        rec = registry([blocker(), blocker()],
                       declared_open_count=2,
                       declared_critical_open=2)
        r = check_blockers(rec)
        self.assertEqual(r["verdict"], "invalid")
        self.assertTrue(any("duplicates" in e
                            for e in r["errors"]))

    def test_open_with_resolution_rejected(self):
        rec = registry([blocker(
            resolved_at="2026-12-24T18:00:00+08:00",
            resolution="已批")],
            declared_open_count=1, declared_critical_open=1)
        self.assertEqual(check_blockers(rec)["verdict"],
                         "invalid")

    def test_resolved_needs_evidence_and_later_time(self):
        base = dict(status="resolved",
                    resolved_at="2026-12-24T18:00:00+08:00",
                    resolution="掌舵人已批钥匙",
                    evidence_hash=hashlib.sha256(
                        b"approval").hexdigest())
        ok = registry([blocker(**base)],
                      declared_open_count=0,
                      declared_resolved_count=1,
                      declared_critical_open=0)
        r = check_blockers(ok)
        self.assertEqual(r["verdict"], "blockers_valid",
                         r["errors"])
        self.assertFalse(r["blocked"])
        for over in ({"evidence_hash": "xyz"},
                     {"resolution": "待补"},
                     {"resolved_at":
                      "2026-12-24T17:06:00+08:00"}):
            bad = copy.deepcopy(ok)
            bad["blockers"][0].update(over)
            self.assertEqual(check_blockers(bad)["verdict"],
                             "invalid", over)

    def test_critical_never_waived_and_waiver_chair_only(self):
        waived = dict(status="waived",
                      waived_by="deeprhys-chair",
                      waiver_reason="改走另一条路线")
        rec = registry([blocker(**waived)],
                       declared_open_count=0,
                       declared_resolved_count=0,
                       declared_critical_open=0)
        self.assertEqual(check_blockers(rec)["verdict"],
                         "invalid")
        rec["blockers"][0]["severity"] = "high"
        self.assertEqual(check_blockers(rec)["verdict"],
                         "blockers_valid")
        rec["blockers"][0]["waived_by"] = "liudi-seat"
        self.assertEqual(check_blockers(rec)["verdict"],
                         "invalid")

    def test_dependency_unknown_self_and_cycle(self):
        for deps in (["semantic-blocker-9"],
                     ["semantic-blocker-1"]):
            rec = registry([blocker(depends_on=deps)],
                           declared_open_count=1,
                           declared_critical_open=1)
            self.assertEqual(check_blockers(rec)["verdict"],
                             "invalid", deps)
        a = blocker(depends_on=["semantic-blocker-2"])
        b = blocker(blocker_id="semantic-blocker-2",
                    title="采集未批", category="code",
                    owner_seat="liudi-seat", severity="high",
                    depends_on=["semantic-blocker-1"])
        rec = registry([a, b])
        r = check_blockers(rec)
        self.assertEqual(r["verdict"], "invalid")
        self.assertTrue(any("cycle" in e for e in r["errors"]))

    def test_resolved_cannot_depend_on_open(self):
        dep_open = blocker()
        resolved = blocker(
            blocker_id="semantic-blocker-2", title="采集未批",
            category="collection_approval",
            owner_seat="deeprhys-chair", severity="high",
            status="resolved",
            resolved_at="2026-12-24T18:00:00+08:00",
            resolution="已批采集",
            evidence_hash=hashlib.sha256(b"c").hexdigest(),
            depends_on=["semantic-blocker-1"])
        rec = registry([dep_open, resolved],
                       declared_open_count=1,
                       declared_resolved_count=1,
                       declared_critical_open=1)
        self.assertEqual(check_blockers(rec)["verdict"],
                         "invalid")

    def test_declared_counts_must_match(self):
        r = check_blockers(registry(declared_open_count=0))
        self.assertEqual(r["verdict"], "invalid")
        self.assertTrue(any("declared_open_count" in e
                            for e in r["errors"]))

    def test_future_and_stale_open_reported(self):
        rec = registry()
        r = check_blockers(rec,
                           as_of="2026-12-24T16:00:00+08:00")
        self.assertEqual(r["verdict"], "invalid")
        r = check_blockers(rec,
                           as_of="2027-02-01T00:00:00+08:00")
        self.assertEqual(r["verdict"], "blockers_valid",
                         r["errors"])
        self.assertEqual(sorted(r["stale_open"]),
                         ["semantic-blocker-1",
                          "semantic-blocker-2"])

    def test_current_cross_check_titles_exact(self):
        cur = {"current": {"blockers": ["Exa 钥匙保留域未批",
                                        "采集未批"]}}
        r = check_blockers(registry(), current_record=cur)
        self.assertEqual(r["verdict"], "blockers_valid",
                         r["errors"])
        cur["current"]["blockers"] = ["采集未批"]
        self.assertEqual(
            check_blockers(registry(),
                           current_record=cur)["verdict"],
            "invalid")

    def test_forbidden_price_and_flip_claim_rejected(self):
        for over in ({"price": 10},
                     {"flips_true_number": True},
                     {"api_key": "should-not-echo"}):
            rec = registry(**over)
            r = check_blockers(rec)
            self.assertEqual(r["verdict"], "invalid", over)
            self.assertNotIn("should-not-echo",
                             json.dumps(r))

    def test_cli_no_record_and_valid(self):
        here = Path(__file__).parent
        proc = subprocess.run(
            [sys.executable, str(here / "blocker_check.py")],
            capture_output=True, text=True)
        self.assertEqual(proc.returncode, 1)
        self.assertIn("no_blocker_record", proc.stdout)
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "blockers.json"
            path.write_text(json.dumps(registry()),
                            encoding="utf-8")
            proc = subprocess.run(
                [sys.executable, str(here / "blocker_check.py"),
                 str(path)], capture_output=True, text=True)
            self.assertEqual(proc.returncode, 0, proc.stdout)
            self.assertIn("blockers_valid", proc.stdout)


if __name__ == "__main__":
    unittest.main()
