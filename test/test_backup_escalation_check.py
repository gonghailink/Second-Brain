import copy, unittest
from datetime import datetime, timedelta, timezone
import backup_escalation_check as m
CST = timezone(timedelta(hours=8))
NOW = datetime(2026, 12, 24, 23, 0, tzinfo=CST)
def entry(**kw):
    e = {"escalation_id":"esc-sync-1","proof_ref":"sync","trigger_code":"overdue",
         "trigger_detail":"同步证逾期未到","level":1,
         "opened_at":"2026-12-24T20:00:00+08:00","opened_by":"sentinel",
         "notified_seat":"liudi-seat","status":"resolved",
         "ack_at":"2026-12-24T20:30:00+08:00","ack_by":"liudi-seat",
         "ack_note":"已认领处理中","resolved_at":"2026-12-24T22:00:00+08:00",
         "resolved_by":"deeprhys-chair","resolution_code":"proof_restored",
         "resolution_note":"同步回执已补齐","counts_toward_proof":False,
         "deletion_executed":False}
    e.update(kw); return e
def register(entries=None, **kw):
    entries = [entry()] if entries is None else entries
    reg = {"escalation_version":1,"kind":"backup-escalation-register",
           "register_id":"escalation-2026-12-24",
           "checked_at":"2026-12-24T22:30:00+08:00",
           "compiled_by":"sentinel","verified_by":"deeprhys-chair",
           "synthetic":False,"entries":entries,
           "declared_total":len(entries),
           "declared_open":sum(1 for e in entries if e.get("status")=="open"),
           "declared_acknowledged":sum(1 for e in entries if e.get("status")=="acknowledged"),
           "declared_resolved":sum(1 for e in entries if e.get("status")=="resolved"),
           "public_claim":False,"escalation_hash":m.escalation_hash(entries),
           "price":None}
    reg.update(kw); return reg
def errs(reg): return m.check_register(reg, now=NOW)[0]
def warns(reg): return m.check_register(reg, now=NOW)[1]
class EscalationTest(unittest.TestCase):
    def test_valid_resolved_ok(self):
        e,w,d = m.check_register(register(), now=NOW)
        self.assertEqual(e,[]); self.assertEqual(w,[])
        self.assertEqual(d["true_number"],"0/4")
        self.assertFalse(d["restorable"]); self.assertFalse(d["flips_true_number"])
        self.assertIsNone(d["price"])
    def test_empty_register_warns(self):
        self.assertIn("no_escalation_register", warns(register([])))
    def test_synthetic_never_counts(self):
        self.assertTrue(any("synthetic" in x for x in errs(register(synthetic=True))))
    def test_price_must_be_null(self):
        self.assertTrue(any("price" in x for x in errs(register(price=1))))
    def test_duplicate_id_rejected(self):
        reg = register([entry(), entry(proof_ref="decrypt")])
        self.assertTrue(any("duplicate" in x for x in errs(reg)))
    def test_duplicate_active_same_proof_level_rejected(self):
        a = entry(status="open", ack_at=None, ack_by=None, ack_note=None,
                  resolved_at=None, resolved_by=None, resolution_code=None, resolution_note=None)
        b = entry(escalation_id="esc-sync-2", status="acknowledged",
                  resolved_at=None, resolved_by=None, resolution_code=None, resolution_note=None)
        self.assertTrue(any("duplicate_active" in x for x in errs(register([a,b]))))
    def test_level_bool_rejected(self):
        self.assertTrue(any("level_invalid" in x for x in errs(register([entry(level=True)]))))
    def test_level2_must_notify_chair_or_helmsman(self):
        self.assertTrue(any("level2" in x for x in errs(register([entry(level=2)]))))
    def test_level3_must_notify_helmsman(self):
        e = entry(level=3, notified_seat="deeprhys-chair", ack_by="deeprhys-chair")
        self.assertTrue(any("level3" in x for x in errs(register([e]))))
    def test_escalation_to_self_rejected(self):
        e = entry(notified_seat="sentinel", ack_by="sentinel")
        self.assertTrue(any("to_self" in x for x in errs(register([e]))))
    def test_open_with_ack_fields_rejected_and_active_named(self):
        e = entry(status="open")
        reg = register([e])
        self.assertTrue(any("open_must_not" in x for x in errs(reg)))
        self.assertTrue(any("active_escalations" in x for x in warns(reg)))
    def test_unacked_overdue_named(self):
        e = entry(status="open", opened_at="2026-12-23T20:00:00+08:00",
                  ack_at=None, ack_by=None, ack_note=None, resolved_at=None,
                  resolved_by=None, resolution_code=None, resolution_note=None)
        self.assertTrue(any("unacked_overdue" in x for x in warns(register([e]))))
    def test_ack_by_must_be_notified(self):
        self.assertTrue(any("ack_by" in x for x in errs(register([entry(ack_by="sentinel")]))))
    def test_ack_before_opened_rejected(self):
        e = entry(ack_at="2026-12-24T19:00:00+08:00")
        self.assertTrue(any("ack_before_opened" in x for x in errs(register([e]))))
    def test_resolver_equals_opener_rejected(self):
        e = entry(opened_by="deeprhys-chair")
        self.assertTrue(any("resolver_equals_opener" in x for x in errs(register([e]))))
    def test_counts_toward_proof_forbidden(self):
        self.assertTrue(any("must_not_count" in x for x in errs(register([entry(counts_toward_proof=True)]))))
    def test_deletion_executed_forbidden(self):
        self.assertTrue(any("deletion_executed" in x for x in errs(register([entry(deletion_executed=True)]))))
    def test_declared_count_mismatch_and_bool(self):
        self.assertTrue(any("declared_total_mismatch" in x for x in errs(register(declared_total=9))))
        self.assertTrue(any("declared_open_not_int" in x for x in errs(register(declared_open=True))))
    def test_hash_mismatch_rejected(self):
        reg = register(); reg["entries"] = [entry(trigger_detail="被改过的说明")]
        self.assertTrue(any("hash_mismatch" in x for x in errs(reg)))
    def test_credential_field_rejected_not_echoed(self):
        reg = register(); reg["entries"][0]["api_key"] = "should-not-echo"
        reg["escalation_hash"] = m.escalation_hash(reg["entries"])
        e = errs(reg)
        self.assertTrue(any("credential_fields_rejected" in x for x in e))
        self.assertFalse(any("should-not-echo" in x for x in e))
    def test_public_claim_blocked_when_active(self):
        e = entry(status="acknowledged", resolved_at=None, resolved_by=None,
                  resolution_code=None, resolution_note=None)
        self.assertTrue(any("public_claim_not_allowed" in x for x in errs(register([e], public_claim=True))))
    def test_stale_register_warns(self):
        reg = register(checked_at="2026-12-22T20:00:00+08:00")
        self.assertIn("stale_escalation_register", warns(reg))
    def test_main_no_args(self):
        self.assertEqual(m.main([]), 1)
if __name__ == "__main__":
    unittest.main()
