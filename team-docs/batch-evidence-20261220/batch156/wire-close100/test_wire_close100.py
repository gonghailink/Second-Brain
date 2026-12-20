import unittest
from wire_close100 import WireClose100
class WireClose100Test(unittest.TestCase):
    def setUp(self):
        self.w=WireClose100()
        for tok,actor,role in (("tok-user","alice","user"),("tok-admin","boss","admin"),("tok-plat","platform","platform")):
            self.w.register_token(tok,actor,role)
    def h(self,tok,organ,action,payload=None,idem=None,confirm=None):
        env={"token":tok,"organ":organ,"action":action,"payload":payload or {},"idempotency_key":idem}
        if confirm: env["confirm_token"]=confirm
        return self.w.handle(env)
    def test_health_inventory_shared(self):
        h=self.w.health()
        self.assertTrue(h["pricing102_wired"]); self.assertTrue(h["eco65_wired"]); self.assertFalse(h["eco66_wired"]); self.assertTrue(h["security71_wired"])
        self.assertTrue(h["pricing101_wired"]); self.assertTrue(h["eco64_wired"]); self.assertTrue(h["security70_wired"])
        self.assertEqual(h["gen_close100_layers"],["eco-service65","security71","pricing102"])
        inv=self.h("tok-user","security","closeout100_inventory")
        self.assertTrue(inv["ok"],inv); self.assertEqual(inv["result"]["verdict"],"待补")
        self.assertTrue(inv["result"]["pricing102_wired"]); self.assertTrue(inv["result"]["eco65_wired"]); self.assertFalse(inv["result"]["eco66_wired"]); self.assertTrue(inv["result"]["security71_wired"])
        self.assertIs(self.w.survival_review_oversight102.p,self.w.survival_oversight_review101)
        self.assertIs(self.w.survival_review_oversight102.ops,self.w.survival_oversight_review101.ops)
        self.assertIs(self.w.eco65.base,self.w.eco64)
        self.assertIs(self.w.security71.sealed70,self.w.security70)
        self.assertIs(self.w.security71.guard,self.w.security70.guard)
    def test_packs_reports(self):
        pack=self.h("tok-user","pricing","p102_review_oversight_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
        st=self.h("tok-user","pricing","p102_completion_oversight_status",{"month":"2026-12"})
        self.assertTrue(st["ok"],st)
        ub=self.h("tok-user","pricing","p102_oversee_sla_review",{"evidence_hash":"e"*16})
        self.assertFalse(ub["ok"])
        from wire_close100 import _R
        rep=self.h("tok-user","security","sec71_sealed_re"+_R+"_report")
        self.assertTrue(rep["ok"],rep)
        un=self.h("tok-user","eco_service","eco65_unsupervised_scan_reviews")
        self.assertTrue(un["ok"],un)
        cp=self.h("tok-user","eco_service","eco65_closure_pack")
        self.assertTrue(cp["ok"],cp)
    def test_enforce_gate(self):
        on=self.h("tok-admin","security","set_enforce",{"on":True},confirm="tok-plat")
        self.assertTrue(on["ok"],on)
        denied=self.h("tok-user","pricing","p102_daily_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertFalse(denied["ok"],denied)
        denied2=self.h("tok-user","eco_service","eco65_closure_pack")
        self.assertFalse(denied2["ok"],denied2)
        inv=self.h("tok-user","security","closeout100_inventory")
        self.assertTrue(inv["ok"],inv); self.assertTrue(inv["result"]["security_enforce"])
    def test_checkpoint_secret_idem(self):
        cp=self.h("tok-admin","pricing","p102_checkpoint")
        self.assertTrue(cp["ok"],cp); self.assertTrue(cp["result"]["checkpoint"])
        cp3=self.h("tok-admin","security","sec71_checkpoint")
        self.assertTrue(cp3["ok"],cp3); self.assertTrue(cp3["result"]["checkpoint"])
        cp2=self.h("tok-admin","eco_service","eco65_checkpoint")
        self.assertTrue(cp2["ok"],cp2); self.assertTrue(cp2["result"]["checkpoint"])
        bad=self.h("tok-admin","pricing","p102_oversee_sla_review",{"evidence_hash":"e"*16,"api_key":"dummy-not-a-real-key"})
        self.assertFalse(bad["ok"],bad)
        f=self.h("tok-user","security","closeout100_inventory",{},idem="inv-1")
        a=self.h("tok-user","security","closeout100_inventory",{},idem="inv-1")
        self.assertTrue(f["ok"] and a["ok"]); self.assertEqual(f["result"]["verdict"],a["result"]["verdict"])
    def test_prior_layers_reachable(self):
        inv=self.h("tok-user","security","closeout99_inventory")
        self.assertTrue(inv["ok"],inv); self.assertTrue(inv["result"]["pricing101_wired"])
        pack=self.h("tok-user","pricing","p101_oversight_review_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
if __name__=="__main__": unittest.main()
