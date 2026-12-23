import unittest
from wire_close64 import WireClose64, _R
class WireClose64Test(unittest.TestCase):
    def setUp(self):
        self.w=WireClose64()
        for tok,actor,role in (("tok-user","alice","user"),("tok-admin","boss","admin"),("tok-plat","platform","platform")):
            self.w.register_token(tok,actor,role)
    def h(self,tok,organ,action,payload=None,idem=None,confirm=None):
        env={"token":tok,"organ":organ,"action":action,"payload":payload or {},"idempotency_key":idem}
        if confirm: env["confirm_token"]=confirm
        return self.w.handle(env)
    def test_health_inventory_shared(self):
        h=self.w.health()
        self.assertTrue(h["eco41_wired"]); self.assertTrue(h["security48_wired"]); self.assertTrue(h["pricing66_wired"])
        self.assertTrue(h["pricing65_wired"])
        self.assertEqual(h["gen_close64_layers"],["eco-service41","security48","pricing66"])
        inv=self.h("tok-user","security","closeout64_inventory")
        self.assertTrue(inv["ok"],inv); self.assertEqual(inv["result"]["verdict"],"待补")
        self.assertTrue(inv["result"]["eco41_wired"]); self.assertTrue(inv["result"]["security48_wired"]); self.assertTrue(inv["result"]["pricing66_wired"])
        self.assertIs(self.w.eco41.base,self.w.eco40)
        self.assertIs(self.w.security48.sealed47,self.w.security47)
        self.assertIs(self.w.survival_review_oversight66.p,self.w.survival_oversight_review65)
        self.assertIs(self.w.survival_review_oversight66.ops,self.w.survival_oversight_review65.ops)
    def test_packs_reports(self):
        pack=self.h("tok-user","pricing","p66_review_oversight_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
        eco=self.h("tok-user","eco_service","eco41_closure_pack")
        self.assertTrue(eco["ok"],eco)
        rep=self.h("tok-user","security","sec48_sealed_re"+_R+"_report")
        self.assertTrue(rep["ok"],rep); self.assertEqual(rep["result"]["verdict"],"待补")
        bad=self.h("tok-admin","eco_service","eco41_supervise_scan_review",{"index":0,"evidence_hash":"e"*16})
        self.assertFalse(bad["ok"],bad)
        ub=self.h("tok-user","pricing","p66_oversee_sla_review",{"evidence_hash":"e"*16})
        self.assertFalse(ub["ok"])
    def test_enforce_gate(self):
        on=self.h("tok-admin","security","set_enforce",{"on":True},confirm="tok-plat")
        self.assertTrue(on["ok"],on)
        denied=self.h("tok-user","pricing","p66_daily_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertFalse(denied["ok"],denied)
        denied2=self.h("tok-user","eco_service","eco41_closure_pack")
        self.assertFalse(denied2["ok"],denied2)
        inv=self.h("tok-user","security","closeout64_inventory")
        self.assertTrue(inv["ok"],inv); self.assertTrue(inv["result"]["security_enforce"])
    def test_checkpoint_secret_idem(self):
        cp=self.h("tok-admin","pricing","p66_checkpoint")
        self.assertTrue(cp["ok"],cp); self.assertTrue(cp["result"]["checkpoint"])
        bad=self.h("tok-admin","pricing","p66_oversee_sla_review",{"evidence_hash":"e"*16,"api_key":"dummy-not-a-real-key"})
        self.assertFalse(bad["ok"],bad)
        f=self.h("tok-user","security","closeout64_inventory",{},idem="inv-1")
        a=self.h("tok-user","security","closeout64_inventory",{},idem="inv-1")
        self.assertTrue(f["ok"] and a["ok"]); self.assertEqual(f["result"]["verdict"],a["result"]["verdict"])
    def test_prior_layers_reachable(self):
        inv=self.h("tok-user","security","closeout63_inventory")
        self.assertTrue(inv["ok"],inv); self.assertTrue(inv["result"]["pricing65_wired"])
        pack=self.h("tok-user","pricing","p65_oversight_review_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
        eco=self.h("tok-user","eco_service","eco40_closure_pack")
        self.assertTrue(eco["ok"],eco)
if __name__=="__main__": unittest.main()
