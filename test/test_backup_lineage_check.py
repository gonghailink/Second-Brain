import copy, hashlib, unittest
from datetime import datetime, timedelta, timezone
import backup_lineage_check as m
CST=timezone(timedelta(hours=8)); NOW=datetime(2026,12,24,22,0,tzinfo=CST)
def h(s): return hashlib.sha256(s.encode()).hexdigest()
def entry(pid,kind,parent,day,depth,children=0):
    return {"package_id":pid,"package_hash":h(pid),"pkg_kind":kind,
            "parent_package_id":parent,
            "created_at":f"2026-12-{day:02d}T05:30:00+08:00",
            "depth":depth,"declared_children":children}
def reg(entries,**over):
    r={"lineage_version":1,"kind":"backup-lineage-register",
       "register_id":"lineage-2026-12-24","checked_at":"2026-12-24T21:00:00+08:00",
       "compiled_by":"deeprhys-chair","verified_by":"sentinel","synthetic":False,
       "entries":entries,
       "declared_total":len(entries),
       "declared_full":sum(1 for e in entries if e["pkg_kind"]=="full"),
       "declared_incremental":sum(1 for e in entries if e["pkg_kind"]=="incremental"),
       "declared_orphans":0,"public_claim":False,
       "lineage_hash":m.lineage_hash(entries),"price":None}
    r.update(over); return r
def good():
    return [entry("pkg-base","full",None,20,0,1),
            entry("pkg-inc1","incremental","pkg-base",21,1,1),
            entry("pkg-inc2","incremental","pkg-inc1",22,2,0)]
class T(unittest.TestCase):
    def chk(self,r): return m.check_register(r,now=NOW)
    def test_good(self):
        e,w,d=self.chk(reg(good())); self.assertEqual((e,w),([],[]))
        self.assertEqual(d["max_depth"],2); self.assertFalse(d["restorable"])
        self.assertFalse(d["flips_true_number"]); self.assertEqual(d["true_number"],"0/4")
    def test_orphan_named(self):
        es=good()+[entry("pkg-lost","incremental","pkg-gone",23,1)]
        e,w,d=self.chk(reg(es,declared_orphans=1))
        self.assertTrue(any("orphan_packages" in x for x in w)); self.assertEqual(d["orphans"],["pkg-lost"])
    def test_full_with_parent(self):
        es=good(); es[0]["parent_package_id"]="pkg-inc1"
        e,_,_=self.chk(reg(es)); self.assertTrue(any("full_must_not_have_parent" in x for x in e))
    def test_incremental_no_parent(self):
        es=good(); es[1]["parent_package_id"]=None
        e,_,_=self.chk(reg(es)); self.assertTrue(any("incremental_parent_required" in x for x in e))
    def test_cycle(self):
        es=[entry("pkg-aaa","incremental","pkg-bbb",20,1),
            entry("pkg-bbb","incremental","pkg-aaa",21,1)]
        e,_,_=self.chk(reg(es)); self.assertTrue(any("cycle" in x or "parent_not_earlier" in x for x in e))
    def test_parent_not_earlier(self):
        es=[entry("pkg-base","full",None,22,0,1),
            entry("pkg-inc1","incremental","pkg-base",21,1)]
        e,_,_=self.chk(reg(es)); self.assertTrue(any("parent_not_earlier" in x for x in e))
    def test_depth_mismatch(self):
        es=good(); es[2]["depth"]=5
        e,_,_=self.chk(reg(es)); self.assertTrue(any("depth_mismatch" in x for x in e))
    def test_children_mismatch(self):
        es=good(); es[0]["declared_children"]=3
        e,_,_=self.chk(reg(es)); self.assertTrue(any("declared_children_mismatch" in x for x in e))
    def test_hash_duplicate(self):
        es=good(); es[1]["package_hash"]=es[0]["package_hash"]
        e,_,_=self.chk(reg(es)); self.assertTrue(any("package_hash_duplicate" in x for x in e))
    def test_id_duplicate(self):
        es=good()+[copy.deepcopy(good()[0])]
        e,_,_=self.chk(reg(es)); self.assertTrue(any("package_id_duplicate" in x for x in e))
    def test_declared_bool(self):
        e,_,_=self.chk(reg(good(),declared_total=True))
        self.assertTrue(any("declared_total_not_int" in x for x in e))
    def test_hash_mismatch(self):
        e,_,_=self.chk(reg(good(),lineage_hash=h("x")))
        self.assertIn("lineage_hash_mismatch",e)
    def test_credential_rejected_no_echo(self):
        r=reg(good()); r["entries"][0]["api_key"]="sk-should-not-echo"
        e,_,_=self.chk(r); self.assertTrue(any("credential_fields_rejected" in x for x in e))
        self.assertNotIn("sk-should-not-echo",str(e))
    def test_empty_and_stale(self):
        e,w,_=self.chk(reg([])); self.assertIn("no_lineage_register",w)
        e,w,_=self.chk(reg(good(),checked_at="2026-12-20T21:00:00+08:00"))
        self.assertIn("stale_lineage_register",w)
    def test_public_claim_blocked_with_orphan(self):
        es=good()+[entry("pkg-lost","incremental","pkg-gone",23,1)]
        e,_,_=self.chk(reg(es,declared_orphans=1,public_claim=True))
        self.assertIn("public_claim_not_allowed",e)
    def test_price_and_synthetic(self):
        e,_,_=self.chk(reg(good(),price=9)); self.assertIn("price_must_be_null",e)
        e,_,_=self.chk(reg(good(),synthetic=True)); self.assertIn("synthetic_never_counts",e)
    def test_main_no_args(self):
        self.assertEqual(m.main([]),1)
if __name__=="__main__": unittest.main()
