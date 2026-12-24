#!/usr/bin/env python3
import sys, unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import blocker_check as bc
import junshi_blockers_check as jbc
from test_blocker_check import entry, reg

NOW = "2026-12-24T20:00:00+08:00"


def hist(regs, **kw):
    p = {"set_id": "junshi-blind-v2", "registries": regs,
         "true_number": "0/31", "price": None}
    p.update(kw)
    return p


def reg1(blockers=None):
    return reg(blockers, declared_at="2026-12-24T18:00:00+08:00")


def reg2(blockers, declared="2026-12-24T19:00:00+08:00"):
    r = reg(blockers, registry_id="junshi-blind-v2-blockers-2",
            declared_at=declared)
    return r


class T(unittest.TestCase):
    def v(self, p):
        return jbc.validate(p, as_of=NOW)

    def test_none_hold(self):
        res = self.v(None)
        self.assertEqual(res["status"], "HOLD_NOT_RECORDED")
        self.assertEqual(res["true_number"], "0/31")
        self.assertFalse(res["flips_true_number"])

    def test_valid_two_registries_resolve_forward(self):
        done = entry(status="resolved",
                     resolved_at="2026-12-24T18:00:00+08:00",
                     resolution="signed and read back",
                     evidence_hash="a" * 64)
        res = self.v(hist([reg1(), reg2([done])]))
        self.assertEqual(res["status"], "VALID_BLOCKERS_HISTORY")
        self.assertEqual((res["registries"], res["open"]), (2, 0))

    def test_blocker_disappears_rejected(self):
        res = self.v(hist([reg1(), reg2([])]))
        self.assertEqual(res["status"], "INVALID")
        self.assertTrue(any("disappeared" in e for e in res["errors"]))

    def test_reopen_rejected(self):
        done = entry(status="resolved",
                     resolved_at="2026-12-24T18:00:00+08:00",
                     resolution="done", evidence_hash="a" * 64)
        res = self.v(hist([reg1([done]), reg2([entry()])]))
        self.assertEqual(res["status"], "INVALID")

    def test_immutable_fields_rejected(self):
        res = self.v(hist([reg1(), reg2([entry(title="renamed blocker")])]))
        self.assertEqual(res["status"], "INVALID")
        res = self.v(hist([reg1(), reg2([entry(owner="liudi-seat")])]))
        self.assertEqual(res["status"], "INVALID")

    def test_registry_number_and_time_must_increase(self):
        same = reg(declared_at="2026-12-24T19:00:00+08:00")
        self.assertEqual(self.v(hist([reg(), same]))["status"], "INVALID")
        early = reg2([entry()], declared="2026-12-24T17:30:00+08:00")
        first = reg(declared_at="2026-12-24T18:00:00+08:00")
        self.assertEqual(self.v(hist([first, early]))["status"], "INVALID")

    def test_invalid_member_registry_rejected(self):
        bad = reg2([entry(title="todo")])
        self.assertEqual(self.v(hist([reg(), bad]))["status"], "INVALID")

    def test_new_blocker_may_appear(self):
        b2 = entry(2, title="second blocker", severity="high")
        res = self.v(hist([reg1(), reg2([entry(), b2])]))
        self.assertEqual(res["status"], "VALID_BLOCKERS_HISTORY")
        self.assertEqual((res["blockers_seen"], res["open"],
                          res["critical_open"]), (2, 2, 1))

    def test_synthetic_price_cred(self):
        self.assertEqual(self.v(hist([reg()], synthetic=True))["status"],
                         "INVALID")
        self.assertEqual(self.v(hist([reg()], price=1))["status"], "INVALID")
        p = hist([reg()]); p["api_key"] = "x"
        res = self.v(p)
        self.assertEqual(res["status"], "INVALID")
        self.assertNotIn('"x"', str(res))

    def test_empty_registries_rejected(self):
        self.assertEqual(self.v(hist([]))["status"], "INVALID")


if __name__ == "__main__":
    unittest.main()
