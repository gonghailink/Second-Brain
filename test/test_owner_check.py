#!/usr/bin/env python3
import copy
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from owner_check import check_owners

OWNERS = {
    "not_started": ("deeprhys-chair", "liudi-seat"),
    "collecting": ("liudi-seat", "deeprhys-chair"),
    "sealed": ("sentinel", "55b-backup"),
    "scoring": ("sentinel", "55b-backup"),
    "judged": ("deeprhys-chair", "55b-backup"),
    "unblinded": ("sentinel", "55b-backup"),
    "passed": ("deeprhys-chair", "sentinel"),
    "accepted": ("deeprhys-chair", "sentinel"),
    "closed": ("deeprhys-chair", "sentinel"),
}


def registry(**over):
    assignments = []
    for stage, (owner, backup) in OWNERS.items():
        assignments.append({
            "stage": stage,
            "owner_seat": owner,
            "backup_seat": backup,
            "responsibility": f"负责 {stage} 阶段推进与回读",
            "assigned_by": "deeprhys-chair",
            "assigned_at": "2026-12-24T17:06:00+08:00",
            "status": "active",
            "acknowledged_at": "2026-12-24T17:10:00+08:00",
            "acknowledged_by": owner,
        })
    rec = {"item": "semantic_contrast100", "price": None,
           "assignments": assignments,
           "current_stage": "not_started",
           "declared_assignment_count": 9,
           "declared_active_count": 9,
           "declared_vacant_count": 0}
    rec.update(over)
    return rec


def stage(rec, name):
    return next(a for a in rec["assignments"]
                if a["stage"] == name)


class OwnerCheckTest(unittest.TestCase):
    def test_valid_full_coverage(self):
        r = check_owners(
            registry(), as_of="2026-12-24T19:40:00+08:00")
        self.assertEqual(r["verdict"], "owners_valid",
                         r["errors"])
        self.assertEqual(r["assignments"], 9)
        self.assertEqual(r["current_owner"], "deeprhys-chair")
        self.assertFalse(r["flips_true_number"])
        self.assertEqual(r["true_number"], "0/68")

    def test_absent_and_empty_are_no_record(self):
        self.assertEqual(check_owners(None)["verdict"],
                         "no_owner_record")
        self.assertEqual(check_owners({})["verdict"],
                         "no_owner_record")
        self.assertEqual(
            check_owners({"assignments": []})["verdict"],
            "no_owner_record")

    def test_synthetic_never_counts(self):
        rec = registry()
        rec["synthetic"] = True
        self.assertEqual(check_owners(rec)["verdict"],
                         "synthetic_not_counted")

    def test_missing_and_duplicate_stage_rejected(self):
        rec = registry()
        rec["assignments"] = rec["assignments"][:-1]
        rec["declared_assignment_count"] = 8
        rec["declared_active_count"] = 8
        r = check_owners(rec)
        self.assertEqual(r["verdict"], "invalid")
        self.assertTrue(any("without an assignment" in e
                            for e in r["errors"]))
        rec = registry()
        rec["assignments"].append(
            copy.deepcopy(rec["assignments"][0]))
        rec["declared_assignment_count"] = 10
        rec["declared_active_count"] = 10
        self.assertEqual(check_owners(rec)["verdict"],
                         "invalid")

    def test_pinned_stage_cannot_be_reassigned(self):
        rec = registry()
        asn = stage(rec, "collecting")
        asn["owner_seat"] = "deeprhys-chair"
        asn["backup_seat"] = "liudi-seat"
        asn["acknowledged_by"] = "deeprhys-chair"
        r = check_owners(rec)
        self.assertEqual(r["verdict"], "invalid")
        self.assertTrue(any("pinned" in e
                            for e in r["errors"]))

    def test_scoring_excludes_collector_and_judge(self):
        for owner in ("liudi-seat", "deeprhys-chair"):
            rec = registry()
            asn = stage(rec, "scoring")
            asn["owner_seat"] = owner
            asn["backup_seat"] = "sentinel"
            asn["acknowledged_by"] = owner
            self.assertEqual(check_owners(rec)["verdict"],
                             "invalid", owner)

    def test_backup_must_differ_and_seats_known(self):
        rec = registry()
        stage(rec, "passed")["backup_seat"] = "deeprhys-chair"
        self.assertEqual(check_owners(rec)["verdict"],
                         "invalid")
        rec = registry()
        stage(rec, "passed")["owner_seat"] = "nobody"
        stage(rec, "passed")["acknowledged_by"] = "nobody"
        self.assertEqual(check_owners(rec)["verdict"],
                         "invalid")

    def test_ack_rules(self):
        rec = registry()
        stage(rec, "passed")["acknowledged_by"] = "sentinel"
        self.assertEqual(check_owners(rec)["verdict"],
                         "invalid")
        rec = registry()
        stage(rec, "passed")["acknowledged_at"] = \
            "2026-12-24T17:00:00+08:00"
        self.assertEqual(check_owners(rec)["verdict"],
                         "invalid")
        rec = registry()
        asn = stage(rec, "passed")
        asn["status"] = "pending_ack"
        self.assertEqual(check_owners(rec)["verdict"],
                         "invalid")

    def test_pending_and_vacant_are_incomplete_not_valid(self):
        rec = registry()
        asn = stage(rec, "passed")
        asn["status"] = "pending_ack"
        asn["acknowledged_at"] = None
        asn["acknowledged_by"] = None
        rec["declared_active_count"] = 8
        r = check_owners(rec,
                         as_of="2027-01-15T00:00:00+08:00")
        self.assertEqual(r["verdict"], "ownership_incomplete")
        self.assertEqual(r["pending_ack"], ["passed"])
        self.assertEqual(r["stale_pending"], ["passed"])
        rec = registry()
        asn = stage(rec, "passed")
        asn.update(status="vacant", owner_seat=None,
                   acknowledged_at=None, acknowledged_by=None)
        rec["declared_active_count"] = 8
        rec["declared_vacant_count"] = 1
        r = check_owners(rec)
        self.assertEqual(r["verdict"], "ownership_incomplete")
        self.assertEqual(r["vacant"], ["passed"])

    def test_handover_chain_and_drift(self):
        rec = registry()
        stage(rec, "passed")["owner_seat"] = "liudi-seat"
        stage(rec, "passed")["backup_seat"] = "sentinel"
        stage(rec, "passed")["acknowledged_by"] = "liudi-seat"
        rec["transfers"] = [{
            "stage": "passed",
            "from_seat": "deeprhys-chair",
            "to_seat": "liudi-seat",
            "reason": "主席派单六弟核过线清单",
            "transferred_at": "2026-12-24T18:00:00+08:00",
            "acknowledged_at": "2026-12-24T18:05:00+08:00",
            "acknowledged_by": "liudi-seat",
        }]
        r = check_owners(rec)
        self.assertEqual(r["verdict"], "owners_valid",
                         r["errors"])
        rec["transfers"][0]["to_seat"] = "55b-backup"
        rec["transfers"][0]["acknowledged_by"] = "55b-backup"
        self.assertEqual(check_owners(rec)["verdict"],
                         "invalid")
        rec = registry()
        rec["transfers"] = [{
            "stage": "closed",
            "from_seat": "deeprhys-chair",
            "to_seat": "liudi-seat",
            "reason": "交出去",
            "transferred_at": "2026-12-24T18:00:00+08:00",
            "acknowledged_at": "2026-12-24T18:05:00+08:00",
            "acknowledged_by": "liudi-seat",
        }]
        self.assertEqual(check_owners(rec)["verdict"],
                         "invalid")

    def test_declared_counts_must_match(self):
        r = check_owners(registry(declared_active_count=0))
        self.assertEqual(r["verdict"], "invalid")
        self.assertTrue(any("declared_active_count" in e
                            for e in r["errors"]))

    def test_blocker_cross_check(self):
        blockers = {"item": "semantic_contrast100",
                    "price": None,
                    "blockers": [{
                        "blocker_id": "semantic-blocker-1",
                        "title": "采集未批",
                        "category": "collection_approval",
                        "owner_seat": "liudi-seat",
                        "blocks_stage": "collecting",
                        "severity": "high",
                        "status": "open",
                        "opened_at":
                            "2026-12-24T17:06:00+08:00",
                        "depends_on": [],
                    }]}
        r = check_owners(registry(),
                         blocker_record=blockers)
        self.assertEqual(r["verdict"], "owners_valid",
                         r["errors"])
        blockers["blockers"][0]["owner_seat"] = "sentinel"
        self.assertEqual(
            check_owners(registry(),
                         blocker_record=blockers)["verdict"],
            "invalid")

    def test_forbidden_price_and_flip_claim_rejected(self):
        for over in ({"price": 10},
                     {"flips_true_number": True},
                     {"api_key": "should-not-echo"}):
            rec = registry(**over)
            r = check_owners(rec)
            self.assertEqual(r["verdict"], "invalid", over)
            self.assertNotIn("should-not-echo",
                             json.dumps(r))

    def test_cli_no_record_and_valid(self):
        here = Path(__file__).parent
        proc = subprocess.run(
            [sys.executable, str(here / "owner_check.py")],
            capture_output=True, text=True)
        self.assertEqual(proc.returncode, 1)
        self.assertIn("no_owner_record", proc.stdout)
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "owners.json"
            path.write_text(json.dumps(registry()),
                            encoding="utf-8")
            proc = subprocess.run(
                [sys.executable, str(here / "owner_check.py"),
                 str(path)], capture_output=True, text=True)
            self.assertEqual(proc.returncode, 0, proc.stdout)
            self.assertIn("owners_valid", proc.stdout)


if __name__ == "__main__":
    unittest.main()
