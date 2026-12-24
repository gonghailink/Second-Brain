#!/usr/bin/env python3
import copy, hashlib, unittest

import junshi_milestones_check as jm

DECLARED = "2026-12-24T22:00:00+08:00"


def h(s):
    return hashlib.sha256(s.encode()).hexdigest()


def milestone(n, **kw):
    m = {"milestone_id": f"junshi-milestone-{n}",
         "title": f"milestone gate number {n}",
         "gate": "roles", "owner": "deeprhys-chair",
         "due_at": f"2026-12-{24 + n}T22:00:00+08:00",
         "status": "planned", "depends_on": [],
         "evidence_hash": None, "done_at": None,
         "blocked_reason": None, "cancelled_reason": None}
    m.update(kw)
    return m


def registry(ms, **kw):
    counts = {"total": len(ms)}
    for s in jm.STATUSES:
        counts[s] = sum(1 for m in ms if m.get("status") == s)
    counts["overdue"] = kw.pop("overdue", 0)
    reg = {"set_id": "junshi-blind-v2",
           "registry_id": "junshi-blind-v2-milestones-1",
           "declared_at": DECLARED,
           "declared_by": "deeprhys-chair",
           "milestones": ms, "declared_counts": counts,
           "true_number": "0/31", "price": None,
           "synthetic": False, "flips_true_number": False,
           "lights_lit": 0}
    reg.update(kw)
    reg["registry_hash"] = jm.registry_digest(reg)
    return reg


def done(n, **kw):
    base = {"status": "done", "evidence_hash": h(f"ev-{n}"),
            "done_at": "2026-12-24T21:00:00+08:00"}
    base.update(kw)
    return milestone(n, **base)


class TestMilestones(unittest.TestCase):
    def test_valid_all_done(self):
        reg = registry([done(1), done(2, depends_on=["junshi-milestone-1"])])
        r = jm.check_registry(reg)
        self.assertEqual(r["status"], "valid", r["errors"])
        self.assertFalse(r["flips_true_number"])
        self.assertIsNone(r["price"])
        self.assertEqual(r["lights_lit"], 0)

    def test_planned_pending(self):
        r = jm.check_registry(registry([milestone(1)]))
        self.assertEqual(r["status"], "pending")
        self.assertEqual(r["pending"], ["junshi-milestone-1"])

    def test_overdue_named(self):
        m = milestone(1, due_at="2026-12-24T21:00:00+08:00")
        r = jm.check_registry(registry([m], overdue=1))
        self.assertEqual(r["overdue"], ["junshi-milestone-1"])
        self.assertEqual(r["status"], "pending")

    def test_duplicate_id_and_title(self):
        reg = registry([milestone(1), milestone(1)])
        r = jm.check_registry(reg)
        self.assertTrue(any("duplicate milestone_id" in e
                            for e in r["errors"]))
        self.assertTrue(any("duplicate title" in e
                            for e in r["errors"]))

    def test_unknown_and_self_dependency(self):
        reg = registry([milestone(1, depends_on=["junshi-milestone-9",
                                                  "junshi-milestone-1"])])
        r = jm.check_registry(reg)
        self.assertTrue(any("unknown dependency" in e
                            for e in r["errors"]))
        self.assertTrue(any("depends on itself" in e
                            for e in r["errors"]))

    def test_dependency_cycle(self):
        reg = registry([
            milestone(1, depends_on=["junshi-milestone-2"]),
            milestone(2, depends_on=["junshi-milestone-1"])])
        r = jm.check_registry(reg)
        self.assertTrue(any("cycle" in e for e in r["errors"]))

    def test_done_dep_not_done(self):
        reg = registry([milestone(1),
                        done(2, depends_on=["junshi-milestone-1"])])
        r = jm.check_registry(reg)
        self.assertTrue(any("not done" in e for e in r["errors"]))

    def test_done_needs_evidence(self):
        reg = registry([done(1, evidence_hash=None)])
        r = jm.check_registry(reg)
        self.assertTrue(any("evidence_hash" in e for e in r["errors"]))

    def test_planned_no_evidence(self):
        reg = registry([milestone(1, evidence_hash=h("x"))])
        r = jm.check_registry(reg)
        self.assertTrue(any("only when done" in e
                            for e in r["errors"]))

    def test_duplicate_evidence(self):
        reg = registry([done(1), done(2, evidence_hash=h("ev-1"))])
        r = jm.check_registry(reg)
        self.assertTrue(any("duplicate evidence" in e
                            for e in r["errors"]))

    def test_blocked_and_cancelled_reasons(self):
        reg = registry([milestone(1, status="blocked"),
                        milestone(2, status="cancelled")])
        r = jm.check_registry(reg)
        self.assertTrue(any("blocked_reason" in e
                            for e in r["errors"]))
        self.assertTrue(any("cancelled_reason" in e
                            for e in r["errors"]))

    def test_gate_owner_mapping(self):
        reg = registry([milestone(1, gate="author",
                                   owner="deeprhys-chair")])
        r = jm.check_registry(reg)
        self.assertTrue(any("owner must be liudi-seat" in e
                            for e in r["errors"]))

    def test_lights_price_flips_synthetic(self):
        for kw in ({"lights_lit": 1}, {"price": 9},
                   {"flips_true_number": True}, {"synthetic": True},
                   {"true_number": "1/31"}):
            r = jm.check_registry(registry([done(1)], **kw))
            self.assertEqual(r["status"], "invalid", kw)

    def test_credential_field_rejected(self):
        m = milestone(1)
        m["api_key"] = "should-not-echo"
        r = jm.check_registry(registry([m]))
        self.assertTrue(any("credential" in e for e in r["errors"]))
        self.assertNotIn("should-not-echo", str(r))

    def test_counts_and_hash_mismatch(self):
        reg = registry([done(1)])
        reg["declared_counts"]["done"] = True
        reg["registry_hash"] = jm.registry_digest(reg)
        r = jm.check_registry(reg)
        self.assertTrue(any("must be int" in e for e in r["errors"]))
        reg2 = registry([done(1)])
        reg2["milestones"][0]["title"] = "tampered title here"
        r2 = jm.check_registry(reg2)
        self.assertTrue(any("registry_hash" in e
                            for e in r2["errors"]))

    def test_due_order_and_unknown_field(self):
        reg = registry([milestone(2), milestone(1)])
        r = jm.check_registry(reg)
        self.assertTrue(any("out of order" in e for e in r["errors"]))
        m = milestone(1)
        m["surprise"] = 1
        r2 = jm.check_registry(registry([m]))
        self.assertTrue(any("unknown fields" in e
                            for e in r2["errors"]))

    def test_dry_run_hold(self):
        self.assertEqual(jm.main([]), 1)


if __name__ == "__main__":
    unittest.main()
