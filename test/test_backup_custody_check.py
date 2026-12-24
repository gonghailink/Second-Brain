import copy, unittest
from datetime import datetime, timedelta, timezone
import backup_custody_check as m
NOW=datetime(2026,12,24,22,30,tzinfo=timezone(timedelta(hours=8)))
H="a"*64
def entry(cid="custody-0001",frm="deeprhys-chair",to="liudi-seat",t="2026-12-24T20:00:00+08:00",seal=True,note=None,h=H,pid="pkg-20261224"):
    return {"custody_id":cid,"package_id":pid,"package_hash":h,"from_seat":frm,"to_seat":to,"transferred_at":t,"seal_intact":seal,"purpose":"store","note":note}
def reg(entries=None):
    entries=entries if entries is not None else [entry(),entry("custody-0002","liudi-seat","sentinel","2026-12-24T21:00:00+08:00")]
    return {"custody_version":1,"kind":m.KIND,"register_id":"custody-2026-12-24","checked_at":"2026-12-24T22:00:00+08:00","compiled_by":"deeprhys-chair","verified_by":"sentinel","synthetic":False,"entries":entries,"declared_total":len(entries),"declared_packages":len({e["package_id"] for e in entries}),"declared_broken_seals":sum(1 for e in entries if e["seal_intact"] is False),"public_claim":False,"custody_hash":m.custody_hash(entries),"price":None}
class T(unittest.TestCase):
    def chk(self,r): return m.check_register(r,now=NOW)
    def test_ok_holders(self):
        e,w,d=self.chk(reg()); self.assertEqual((e,w),([],[])); self.assertEqual(d["current_holders"]["pkg-20261224"],"sentinel"); self.assertFalse(d["restorable"])
    def test_chain_broken(self):
        r=reg([entry(),entry("custody-0002","deeprhys-chair","sentinel","2026-12-24T21:00:00+08:00")]); self.assertTrue(any("chain_broken" in x for x in self.chk(r)[0]))
    def test_hash_changed(self):
        r=reg([entry(),entry("custody-0002","liudi-seat","sentinel","2026-12-24T21:00:00+08:00",h="b"*64)]); self.assertTrue(any("hash_changed" in x for x in self.chk(r)[0]))
    def test_self_transfer(self):
        r=reg([entry(to="deeprhys-chair")]); self.assertTrue(any("self_transfer" in x for x in self.chk(r)[0]))
    def test_broken_seal_needs_note(self):
        r=reg([entry(seal=False)]); self.assertTrue(any("broken_seal_note" in x for x in self.chk(r)[0]))
    def test_broken_seal_blocks_public(self):
        r=reg([entry(seal=False,note="封条破损已登记待查")]); r["public_claim"]=True; self.assertIn("public_claim_not_allowed",self.chk(r)[0])
    def test_duplicate_id(self):
        r=reg([entry(),entry(frm="liudi-seat",to="sentinel",t="2026-12-24T21:00:00+08:00")]); self.assertTrue(any("duplicate" in x for x in self.chk(r)[0]))
    def test_declared_bool_rejected(self):
        r=reg(); r["declared_total"]=True; self.assertIn("declared_total_not_int",self.chk(r)[0])
    def test_declared_mismatch(self):
        r=reg(); r["declared_packages"]=9; self.assertTrue(any("declared_packages_mismatch" in x for x in self.chk(r)[0]))
    def test_hash_mismatch(self):
        r=reg(); r["custody_hash"]="0"*64; self.assertIn("custody_hash_mismatch",self.chk(r)[0])
    def test_credential_rejected_no_echo(self):
        r=reg(); r["entries"][0]["passphrase"]="should-not-echo"; e,_,_=self.chk(r); self.assertTrue(any("credential_fields" in x for x in e)); self.assertNotIn("should-not-echo",str(e))
    def test_synthetic_and_price(self):
        r=reg(); r["synthetic"]=True; r["price"]=1; e=self.chk(r)[0]; self.assertIn("synthetic_never_counts",e); self.assertIn("price_must_be_null",e)
    def test_empty_warns(self):
        e,w,d=self.chk(reg([])); self.assertIn("no_custody_register",w); self.assertEqual(d["true_number"],"0/4")
    def test_stale(self):
        r=reg(); r["checked_at"]="2026-12-20T22:00:00+08:00"; self.assertIn("stale_custody_register",self.chk(r)[1])
    def test_time_not_increasing(self):
        r=reg([entry(),entry("custody-0002","liudi-seat","sentinel","2026-12-24T20:00:00+08:00")]); self.assertTrue(any("not_increasing" in x for x in self.chk(r)[0]))
    def test_compiler_equals_verifier(self):
        r=reg(); r["verified_by"]="deeprhys-chair"; self.assertIn("compiler_equals_verifier",self.chk(r)[0])
if __name__=="__main__": unittest.main()
