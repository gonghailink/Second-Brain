import unittest
from datetime import datetime, timedelta, timezone
import backup_gaps_check as m
CST=timezone(timedelta(hours=8)); NOW=datetime(2026,12,24,22,0,tzinfo=CST)
def entry(n,status="closed",severity="medium",due="2026-12-30T20:00:00+08:00"):
    closed=status=="closed"
    return {"gap_id":f"gap-item-{n}","proof_ref":"sync","title":"known backup gap item",
      "severity":severity,"owner_seat":"liudi-seat",
      "opened_at":"2026-12-24T20:00:00+08:00","due_at":due,"status":status,
      "closed_at":"2026-12-24T20:30:00+08:00" if closed else None,
      "evidence_hash":f"{n:064x}" if closed else None,
      "resolution_note":"gap closed with evidence" if closed else None}
def reg(entries=None):
    entries=entries if entries is not None else [entry(1),entry(2)]
    checked=datetime(2026,12,24,21,0,tzinfo=CST)
    overdue=sum(e["status"]!="closed" and datetime.fromisoformat(e["due_at"])<checked for e in entries)
    severe=sum(e["status"]!="closed" and e["severity"] in ("critical","high") for e in entries)
    r={"gaps_version":1,"kind":m.KIND,"register_id":"gaps-2026-12-24",
      "checked_at":"2026-12-24T21:00:00+08:00","compiled_by":"liudi-seat","verified_by":"sentinel",
      "synthetic":False,"entries":entries,"declared_total":len(entries),
      "declared_open":sum(e["status"]=="open" for e in entries),
      "declared_in_progress":sum(e["status"]=="in_progress" for e in entries),
      "declared_closed":sum(e["status"]=="closed" for e in entries),
      "declared_overdue":overdue,"declared_severe_open":severe,
      "public_claim":False,"gaps_hash":"","price":None}
    r["gaps_hash"]=m.gaps_hash(entries); return r
class T(unittest.TestCase):
    def chk(self,r): return m.check_register(r,now=NOW)
    def test_ok(self):
        e,w,d=self.chk(reg()); self.assertEqual((e,w),([],[]))
        self.assertFalse(d["restorable"]); self.assertFalse(d["flips_true_number"])
    def test_open_low_not_overdue_ok(self):
        e,w,d=self.chk(reg([entry(1,"open","low")])); self.assertEqual((e,w),([],[]))
    def test_overdue_named(self):
        e,w,d=self.chk(reg([entry(1,"open","low","2026-12-24T20:30:00+08:00")]))
        self.assertIn("overdue_gaps",str(w)); self.assertEqual(d["overdue_gaps"],["gap-item-1"])
    def test_severe_open_named(self):
        e,w,d=self.chk(reg([entry(1,"in_progress","critical")]))
        self.assertIn("open_severe_gaps",str(w))
    def test_closed_needs_hash(self):
        en=entry(1); en["evidence_hash"]=None
        e,w,d=self.chk(reg([en])); self.assertTrue(any("evidence_hash_required" in x for x in e))
    def test_closed_needs_note(self):
        en=entry(1); en["resolution_note"]=None
        e,w,d=self.chk(reg([en])); self.assertTrue(any("resolution_note" in x for x in e))
    def test_unclosed_with_evidence_rejected(self):
        en=entry(1,"open"); en["evidence_hash"]="a"*64
        e,w,d=self.chk(reg([en])); self.assertTrue(any("unclosed_must_not_have_evidence" in x for x in e))
    def test_duplicate_id_and_hash(self):
        a,b=entry(1),entry(1)
        e,w,d=self.chk(reg([a,b])); self.assertTrue(any("duplicate" in x for x in e))
    def test_due_order(self):
        en=entry(1,"open","low","2026-12-24T19:00:00+08:00")
        e,w,d=self.chk(reg([en])); self.assertTrue(any("due_not_after" in x for x in e))
    def test_closed_before_opened(self):
        en=entry(1); en["closed_at"]="2026-12-24T19:00:00+08:00"
        e,w,d=self.chk(reg([en])); self.assertTrue(any("closed_before" in x for x in e))
    def test_bad_proof_severity_owner(self):
        en=entry(1); en["proof_ref"]="nope"; en["severity"]="urgent"; en["owner_seat"]="nobody"
        e,w,d=self.chk(reg([en]))
        self.assertTrue(any("proof_ref" in x for x in e))
        self.assertTrue(any("severity" in x for x in e))
        self.assertTrue(any("owner_seat" in x for x in e))
    def test_declared_bool(self):
        r=reg(); r["declared_total"]=True
        e,w,d=self.chk(r); self.assertTrue(any("not_int" in x for x in e))
    def test_hash_mismatch(self):
        r=reg(); r["entries"][0]["title"]="tampered gap title"
        e,w,d=self.chk(r); self.assertTrue(any("gaps_hash" in x for x in e))
    def test_credential_rejected(self):
        r=reg(); r["entries"][0]["api_key"]="x"; r["gaps_hash"]=m.gaps_hash(r["entries"])
        e,w,d=self.chk(r); self.assertTrue(any("credential" in x for x in e))
        self.assertNotIn('"x"',str(e))
    def test_empty(self):
        e,w,d=self.chk(reg([])); self.assertIn("no_gaps_register",w)
        self.assertEqual(d["true_number"],"0/4"); self.assertIsNone(d["price"])
    def test_price_and_synthetic(self):
        r=reg(); r["price"]=1; r["synthetic"]=True
        e,w,d=self.chk(r)
        self.assertTrue(any("price" in x for x in e))
        self.assertTrue(any("synthetic" in x for x in e))
    def test_public_claim_blocked_severe(self):
        r=reg([entry(1,"open","high")]); r["public_claim"]=True
        e,w,d=self.chk(r); self.assertTrue(any("public_claim" in x for x in e))
    def test_stale_register(self):
        r=reg(); r["checked_at"]="2026-12-20T21:00:00+08:00"
        e,w,d=self.chk(r); self.assertIn("stale_gaps_register",w)
if __name__=="__main__": unittest.main()
