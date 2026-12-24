#!/usr/bin/env python3
import copy, unittest
from datetime import datetime, timezone
import current_check as cc
import ledger_check as lc

NOW = datetime(2026, 12, 24, 20, 0, tzinfo=timezone.utc)

def make(**kw):
    cur = {
        "set_id": "junshi-blind-v2",
        "current_id": "junshi-blind-v2-current-1",
        "declared_at": "2026-12-24T19:00:00+08:00",
        "declared_by": "deeprhys-chair",
        "stage": None, "lit_cells": [], "declared_true_number": "0/31",
        "missing_gates": 5,
        "blockers": ["pipeline signature missing", "sentinel overlap missing"],
        "next_gate": "roles",
        "source_hash": "a" * 64,
        "rationale": "evening current-state declaration",
        "true_number": "0/31", "price": None, "supersedes": None,
    }
    cur.update(kw)
    cur["current_hash"] = cc.current_digest(cur)
    return cur

def v(cur, **kw):
    kw.setdefault("as_of", NOW)
    return cc.validate(cur, **kw)

class CurrentCheckTest(unittest.TestCase):
    def test_none_hold(self):
        r = v(None)
        self.assertEqual(r["status"], "HOLD_NOT_DECLARED")
        self.assertEqual(r["true_number"], "0/31")
        self.assertFalse(r["flips_true_number"])

    def test_valid_not_started(self):
        r = v(make())
        self.assertEqual(r["status"], "VALID_CURRENT", r)
        self.assertEqual(r["next_gate"], "roles")

    def test_valid_mid_stage(self):
        r = v(make(stage="seal", next_gate="dispatch"))
        self.assertEqual(r["status"], "VALID_CURRENT", r)

    def test_next_gate_skip_rejected(self):
        r = v(make(stage="seal", next_gate="submit"))
        self.assertEqual(r["status"], "INVALID")

    def test_lights_next_gate_null(self):
        r = v(make(stage="lights", next_gate=None, missing_gates=0,
                   blockers=[]))
        self.assertEqual(r["status"], "VALID_CURRENT", r)

    def test_gates_blockers_contradiction(self):
        self.assertEqual(v(make(blockers=[]))["status"], "INVALID")
        self.assertEqual(
            v(make(missing_gates=0))["status"], "INVALID")

    def test_blocker_placeholder_and_repeat(self):
        self.assertEqual(v(make(blockers=["待补"]))["status"], "INVALID")
        self.assertEqual(
            v(make(blockers=["x gate", "x gate"]))["status"], "INVALID")

    def test_declared_true_mismatch(self):
        r = v(make(declared_true_number="31/31"))
        self.assertEqual(r["status"], "INVALID")

    def test_lit_before_lights_rejected(self):
        r = v(make(stage="judgement", next_gate="lights",
                   lit_cells=["P1"], declared_true_number="1/31"))
        self.assertEqual(r["status"], "INVALID")

    def test_lit_without_ledger_rejected(self):
        r = v(make(stage="lights", next_gate=None, lit_cells=["P1"],
                   declared_true_number="1/31", missing_gates=0,
                   blockers=[]))
        self.assertEqual(r["status"], "INVALID")

    def test_stale_and_future(self):
        old = make(declared_at="2026-12-01T19:00:00+08:00")
        self.assertEqual(v(old)["status"], "STALE_CURRENT")
        fut = make(declared_at="2027-01-01T19:00:00+08:00")
        self.assertEqual(v(fut)["status"], "INVALID")

    def test_snapshot_registry_drift(self):
        cur = make(stage="seal", next_gate="dispatch")
        self.assertEqual(v(cur, snapshot={"stage": "roles",
                                          "lit_cells": []})["status"],
                         "INVALID")
        self.assertEqual(
            v(cur, registry={"declared_current_stage": "seal"})["status"],
            "VALID_CURRENT")
        self.assertEqual(
            v(cur, registry={"declared_current_stage": None})["status"],
            "INVALID")

    def test_synthetic_price_cred_tamper(self):
        self.assertEqual(v(make(synthetic=True))["status"], "INVALID")
        self.assertEqual(v(make(price=9))["status"], "INVALID")
        bad = make(); bad["api_key"] = "x"
        bad["current_hash"] = cc.current_digest(bad)
        r = v(bad)
        self.assertEqual(r["status"], "INVALID")
        self.assertNotIn('"x"', str(r))
        tam = make(); tam["missing_gates"] = 0
        self.assertEqual(v(tam)["status"], "INVALID")

    def test_stages_match_registry(self):
        import registry_check as rc
        self.assertEqual(cc.STAGES, rc.STAGE_NAMES)
        self.assertEqual(cc.CELLS, lc.CELLS)

if __name__ == "__main__":
    unittest.main()
