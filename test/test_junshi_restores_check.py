import copy, unittest
from datetime import datetime, timezone
import junshi_restores_check as jrc
from test_restore_check import entry, make, fix, H

NOW = datetime(2026, 12, 24, 20, 0, tzinfo=timezone.utc)

def log(num=1, declared="2026-12-24T19:00:00+08:00", entries=None):
    d = make(entries)
    d["log_id"] = f"junshi-blind-v2-restores-{num}"
    d["declared_at"] = declared
    return fix(d)

def hist(*logs):
    return {"set_id": "junshi-blind-v2", "logs": list(logs),
            "true_number": "0/31", "price": None}

def second_entry():
    ah = H("sealed-scores")
    return entry(restore_id="junshi-restore-2", kind="scores",
                 reason="lost",
                 incident_at="2026-12-24T18:05:00+08:00",
                 artifact_hash=ah, artifact_bytes=99,
                 restored_hash=ah, restored_bytes=99,
                 restored_at="2026-12-24T18:20:00+08:00",
                 verified_at="2026-12-24T18:50:00+08:00")

def pending_entry():
    e = entry(status="pending_verification")
    e.pop("verified_by"); e.pop("verified_at")
    return e

class T(unittest.TestCase):
    def chk(self, p): return jrc.validate(p, as_of=NOW)

    def test_valid_history_adding_event(self):
        p = hist(log(1), log(2, "2026-12-24T19:30:00+08:00",
                             [entry(), second_entry()]))
        r = self.chk(p)
        self.assertEqual(r["status"], "VALID_RESTORES_HISTORY")
        self.assertEqual((r["logs"], r["restores"], r["verified"]), (2, 2, 2))
        self.assertFalse(r["flips_true_number"]); self.assertIsNone(r["price"])

    def test_none_hold(self):
        r = self.chk(None)
        self.assertEqual(r["status"], "HOLD_NOT_RECORDED")
        self.assertEqual(r["true_number"], "0/31")

    def test_number_not_increasing(self):
        p = hist(log(1), log(1, "2026-12-24T19:30:00+08:00"))
        self.assertTrue(any("number not increasing" in e
                            for e in self.chk(p)["errors"]))

    def test_declared_not_increasing(self):
        p = hist(log(1), log(2, "2026-12-24T19:00:00+08:00"))
        self.assertTrue(any("declared_at not increasing" in e
                            for e in self.chk(p)["errors"]))

    def test_declared_in_future(self):
        p = hist(log(1, "2026-12-25T19:00:00+08:00"))
        self.assertTrue(any("declared_in_future" in e
                            for e in self.chk(p)["errors"]))

    def test_restore_disappeared(self):
        p = hist(log(1), log(2, "2026-12-24T19:30:00+08:00", []))
        self.assertTrue(any("disappeared" in e
                            for e in self.chk(p)["errors"]))

    def test_identity_changed(self):
        e2 = entry(source_store="github-shelf",
                   source_holder="deeprhys-chair")
        p = hist(log(1), log(2, "2026-12-24T19:30:00+08:00", [e2]))
        self.assertTrue(any("source_store changed" in e
                            for e in self.chk(p)["errors"]))

    def test_terminal_revoked(self):
        p = hist(log(1),
                 log(2, "2026-12-24T19:30:00+08:00", [pending_entry()]))
        self.assertTrue(any("terminal status" in e
                            for e in self.chk(p)["errors"]))

    def test_terminal_receipt_changed(self):
        e2 = entry(verified_by="deeprhys-chair",
                   verified_at="2026-12-24T18:45:00+08:00")
        p = hist(log(1), log(2, "2026-12-24T19:30:00+08:00", [e2]))
        self.assertTrue(any("verified_by changed after" in e
                            for e in self.chk(p)["errors"]))

    def test_pending_advances_to_verified_ok(self):
        p = hist(log(1, entries=[pending_entry()]),
                 log(2, "2026-12-24T19:30:00+08:00", [entry()]))
        r = self.chk(p)
        self.assertEqual(r["status"], "VALID_RESTORES_HISTORY")
        self.assertEqual(r["old_pending_logs"], 1)

    def test_pending_advances_to_failed_latest_pending(self):
        e2 = entry(status="failed",
                   failure_reason="copy unreadable in cold store")
        e2.pop("verified_by"); e2.pop("verified_at")
        p = hist(log(1, entries=[pending_entry()]),
                 log(2, "2026-12-24T19:30:00+08:00", [e2]))
        r = self.chk(p)
        self.assertEqual(r["status"], "PENDING_RESTORES_HISTORY")
        self.assertEqual(r["failed"], 1)
        self.assertTrue(any("restore_failed" in x for x in r["pending"]))

    def test_pending_hash_changed(self):
        e1 = pending_entry()
        e2 = entry(restored_hash=H("other"))
        p = hist(log(1, entries=[e1]),
                 log(2, "2026-12-24T19:30:00+08:00", [e2]))
        errs = self.chk(p)["errors"]
        self.assertTrue(any("restored_hash changed across" in e
                            for e in errs))

    def test_incident_replay_new_id(self):
        e2 = entry(restore_id="junshi-restore-2",
                   restored_at="2026-12-24T18:10:00+08:00",
                   verified_at="2026-12-24T18:40:00+08:00")
        p = hist(log(1),
                 log(2, "2026-12-24T19:30:00+08:00", [entry(), e2]))
        self.assertTrue(any("incident replay" in e
                            for e in self.chk(p)["errors"]))

    def test_latest_empty_pending(self):
        r = self.chk(hist(log(1, entries=[])))
        self.assertEqual(r["status"], "PENDING_RESTORES_HISTORY")
        self.assertIn("no_restores_recorded", r["pending"])

    def test_single_invalid_propagates(self):
        e1 = entry(cleartext_exposed=True)
        r = self.chk(hist(log(1, entries=[e1])))
        self.assertEqual(r["status"], "INVALID")
        self.assertTrue(any("log[0] invalid" in e for e in r["errors"]))

    def test_synthetic_price_cred_rejected(self):
        p = hist(log(1)); p["synthetic"] = True; p["price"] = 1
        p["api_key"] = "secret-value"
        e = self.chk(p)["errors"]
        self.assertTrue(any("synthetic" in x for x in e))
        self.assertTrue(any("price must be null" in x for x in e))
        self.assertTrue(any("credential" in x for x in e))
        self.assertNotIn("secret-value", " ".join(e))

if __name__ == "__main__":
    unittest.main()
