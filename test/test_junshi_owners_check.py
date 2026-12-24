import copy, unittest
from datetime import datetime, timezone, timedelta
import junshi_owners_check as joc
import owner_check as oc

NOW = datetime(2026, 12, 24, 20, 0, tzinfo=timezone.utc)
H = "a" * 64
OWNERS = {"roles": ("deeprhys-chair", "sentinel"),
          "capability": ("deeprhys-chair", "liudi-seat"),
          "authoring_order": ("deeprhys-chair", "sentinel"),
          "questions": ("liudi-seat", "deeprhys-chair"),
          "seal": ("deeprhys-chair", "sentinel"),
          "dispatch": ("deeprhys-chair", "liudi-seat"),
          "submit": ("junshi-pipeline", "deeprhys-chair"),
          "unseal": ("sentinel", "deeprhys-chair"),
          "scores": ("deeprhys-chair", "sentinel"),
          "judgement": ("deeprhys-chair", "sentinel"),
          "lights": ("deeprhys-chair", "sentinel")}


def make(num=1, ack=True, declared_hours_ago=2):
    declared = NOW - timedelta(hours=declared_hours_ago)
    assigns = []
    for st in oc.STAGES:
        o, b = OWNERS[st]
        assigns.append({"stage": st, "owner": o, "backup": b,
                        "acked_at": NOW.isoformat() if ack else None,
                        "ack_hash": H if ack else None, "transfers": []})
    d = {"set_id": "junshi-blind-v2",
         "registry_id": f"junshi-blind-v2-owners-{num}",
         "declared_at": declared.isoformat(),
         "declared_by": "deeprhys-chair", "assignments": assigns,
         "declared_assigned": 11, "declared_acked": 11 if ack else 0,
         "true_number": "0/31", "price": None}
    d["registry_hash"] = oc.canon_hash(d, "registry_hash")
    return d


def rehash(d):
    d["registry_hash"] = oc.canon_hash(d, "registry_hash")
    return d


def payload(regs):
    return {"set_id": "junshi-blind-v2", "registries": regs,
            "true_number": "0/31", "price": None}


class T(unittest.TestCase):
    def chk(self, regs):
        return joc.validate(payload(regs), as_of=NOW)

    def test_valid_two_registries(self):
        r = self.chk([make(1, declared_hours_ago=3),
                      make(2, declared_hours_ago=1)])
        self.assertEqual(r["status"], "VALID_OWNERS_HISTORY")
        self.assertEqual((r["registries"], r["acked"]), (2, 11))
        self.assertEqual(r["true_number"], "0/31")
        self.assertFalse(r["flips_true_number"])

    def test_none_hold(self):
        r = joc.validate(None, as_of=NOW)
        self.assertEqual(r["status"], "HOLD_NOT_RECORDED")

    def test_unacked_then_acked_ok(self):
        r = self.chk([make(1, ack=False, declared_hours_ago=3),
                      make(2, declared_hours_ago=1)])
        self.assertEqual(r["status"], "VALID_OWNERS_HISTORY")

    def test_latest_unacked_pending(self):
        r = self.chk([make(1, ack=False, declared_hours_ago=1)])
        self.assertEqual(r["status"], "PENDING_OWNERS_HISTORY")
        self.assertEqual(len(r["pending"]), 11)

    def test_number_not_increasing(self):
        r = self.chk([make(2, declared_hours_ago=3),
                      make(2, declared_hours_ago=1)])
        self.assertTrue(any("number not increasing" in e
                            for e in r["errors"]))

    def test_declared_not_increasing(self):
        r = self.chk([make(1, declared_hours_ago=1),
                      make(2, declared_hours_ago=3)])
        self.assertTrue(any("declared_at not increasing" in e
                            for e in r["errors"]))

    def test_ack_disappears(self):
        r = self.chk([make(1, declared_hours_ago=3),
                      make(2, ack=False, declared_hours_ago=1)])
        self.assertTrue(any("ack disappeared" in e for e in r["errors"]))

    def test_ack_changed(self):
        d2 = make(2, declared_hours_ago=1)
        d2["assignments"][0]["ack_hash"] = "b" * 64
        r = self.chk([make(1, declared_hours_ago=3), rehash(d2)])
        self.assertTrue(any("ack changed" in e for e in r["errors"]))

    def test_transfer_append_ok(self):
        d2 = make(2, declared_hours_ago=1)
        d2["assignments"][0]["transfers"] = [{
            "from_seat": "deeprhys-chair", "to_seat": "liudi-seat",
            "at": NOW.isoformat(), "reason": "chair unavailable",
            "evidence_hash": H}]
        r = self.chk([make(1, declared_hours_ago=3), rehash(d2)])
        self.assertEqual(r["status"], "VALID_OWNERS_HISTORY")

    def test_transfer_rewritten(self):
        tr = {"from_seat": "deeprhys-chair", "to_seat": "liudi-seat",
              "at": NOW.isoformat(), "reason": "chair unavailable",
              "evidence_hash": H}
        d1 = make(1, declared_hours_ago=3)
        d1["assignments"][0]["transfers"] = [tr]
        d2 = make(2, declared_hours_ago=1)  # 移交记录被删
        r = self.chk([rehash(d1), d2])
        self.assertTrue(any("transfers rewritten" in e
                            for e in r["errors"]))

    def test_base_owner_change_rejected(self):
        d2 = make(2, declared_hours_ago=1)
        d2["assignments"][0]["owner"] = "liudi-seat"
        r = self.chk([make(1, declared_hours_ago=3), rehash(d2)])
        self.assertTrue(any("base owner changed" in e
                            for e in r["errors"]))

    def test_invalid_registry_rejected(self):
        d2 = make(2, declared_hours_ago=1)
        d2["assignments"][3]["owner"] = "deeprhys-chair"  # 破钉死出题席
        r = self.chk([make(1, declared_hours_ago=3), rehash(d2)])
        self.assertEqual(r["status"], "INVALID")

    def test_synthetic_price_true(self):
        p = payload([make(1, declared_hours_ago=1)])
        p["synthetic"] = True
        p["price"] = 1
        p["true_number"] = "31/31"
        r = joc.validate(p, as_of=NOW)
        self.assertEqual(r["status"], "INVALID")
        self.assertEqual(len(r["errors"]), 3)

    def test_credential_field(self):
        p = payload([make(1, declared_hours_ago=1)])
        p["api_key"] = "x"
        r = joc.validate(p, as_of=NOW)
        self.assertTrue(any("credential" in e for e in r["errors"]))


if __name__ == "__main__":
    unittest.main()
