import unittest
from wire_close119 import WireClose119
class WireClose119Test(unittest.TestCase):
    def setUp(self):
        self.w=WireClose119()
        for tok,actor,role in (("tok-user","alice","user"),("tok-admin","boss","admin"),("tok-plat","platform","platform")):
            self.w.register_token(tok,actor,role)
    def h(self,tok,organ,action,payload=None,idem=None,confirm=None):
        env={"token":tok,"organ":organ,"action":action,"payload":payload or {},"idempotency_key":idem}
        if confirm: env["confirm_token"]=confirm
        return self.w.handle(env)
    def test_health_inventory_shared(self):
        h=self.w.health()
        self.assertTrue(h["pricing121_wired"]); self.assertTrue(h["eco84_wired"]); self.assertFalse(h["eco85_wired"]); self.assertTrue(h["security90_wired"])
        self.assertTrue(h["pricing120_wired"]); self.assertTrue(h["security89_wired"])
        self.assertEqual(h["gen_close119_layers"],["eco84","security90","pricing121"])
        inv=self.h("tok-user","security","closeout119_inventory")
        self.assertTrue(inv["ok"],inv); self.assertEqual(inv["result"]["verdict"],"待补")
        self.assertTrue(inv["result"]["pricing121_wired"]); self.assertTrue(inv["result"]["eco84_wired"]); self.assertFalse(inv["result"]["eco85_wired"]); self.assertTrue(inv["result"]["security90_wired"])
        self.assertIs(self.w.eco84.base,self.w.eco83)
        self.assertIs(self.w.survival_oversight_review121.p,self.w.survival_review_oversight120)
        self.assertIs(self.w.survival_oversight_review121.ops,self.w.survival_review_oversight120.ops)
        self.assertIs(self.w.security90.sealed89,self.w.security89)
        self.assertIs(self.w.security90.guard,self.w.security89.guard)
    def test_packs_reports(self):
        pack=self.h("tok-user","pricing","p121_review_oversight_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
        st=self.h("tok-user","pricing","p121_completion_review_status",{"month":"2026-12"})
        self.assertTrue(st["ok"],st)
        ub=self.h("tok-user","pricing","p121_review_sla_oversight",{"evidence_hash":"e"*16})
        self.assertFalse(ub["ok"])
        from wire_close119 import _R
        rep=self.h("tok-user","security","sec90_sealed_re"+_R+"_report")
        self.assertTrue(rep["ok"],rep)
        un=self.h("tok-user","eco_service","eco84_unreviewed_scan_supervisions")
        self.assertTrue(un["ok"],un)
    def test_enforce_gate(self):
        on=self.h("tok-admin","security","set_enforce",{"on":True},confirm="tok-plat")
        self.assertTrue(on["ok"],on)
        denied=self.h("tok-user","pricing","p121_daily_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertFalse(denied["ok"],denied)
        denied2=self.h("tok-user","eco_service","eco84_closure_pack")
        self.assertFalse(denied2["ok"],denied2)
        inv=self.h("tok-user","security","closeout119_inventory")
        self.assertTrue(inv["ok"],inv); self.assertTrue(inv["result"]["security_enforce"])
    def test_checkpoint_secret_idem(self):
        cp=self.h("tok-admin","pricing","p121_checkpoint")
        self.assertTrue(cp["ok"],cp); self.assertTrue(cp["result"]["checkpoint"])
        cp2=self.h("tok-admin","eco_service","eco84_checkpoint")
        self.assertTrue(cp2["ok"],cp2); self.assertTrue(cp2["result"]["checkpoint"])
        cp3=self.h("tok-admin","security","sec90_checkpoint")
        self.assertTrue(cp3["ok"],cp3); self.assertTrue(cp3["result"]["checkpoint"])
        bad=self.h("tok-admin","pricing","p121_review_sla_oversight",{"evidence_hash":"e"*16,"api_key":"dummy-not-a-real-key"})
        self.assertFalse(bad["ok"],bad)
        f=self.h("tok-user","security","closeout119_inventory",{},idem="inv-1")
        a=self.h("tok-user","security","closeout119_inventory",{},idem="inv-1")
        self.assertTrue(f["ok"] and a["ok"]); self.assertEqual(f["result"]["verdict"],a["result"]["verdict"])
    def test_prior_layers_reachable(self):
        inv=self.h("tok-user","security","closeout118_inventory")
        self.assertTrue(inv["ok"],inv); self.assertTrue(inv["result"]["pricing120_wired"])
        pack=self.h("tok-user","pricing","p120_review_oversight_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
if __name__=="__main__": unittest.main()
