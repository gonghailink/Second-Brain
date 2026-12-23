import unittest
from wire_close45 import WireClose45
class WireClose45Test(unittest.TestCase):
    def setUp(self):
        self.w=WireClose45()
        for tok,actor,role in (("tok-user","alice","user"),("tok-admin","boss","admin"),("tok-plat","platform","platform")):
            self.w.register_token(tok,actor,role)
    def h(self,tok,organ,action,payload=None,idem=None,confirm=None):
        env={"token":tok,"organ":organ,"action":action,"payload":payload or {},"idempotency_key":idem}
        if confirm: env["confirm_token"]=confirm
        return self.w.handle(env)
    def test_health_inventory_shared(self):
        h=self.w.health()
        for k in ("eco31_wired","pricing47_wired","pricing46_wired","eco30_wired","security37_wired"): self.assertTrue(h[k],k)
        self.assertFalse(h["security38_wired"])
        self.assertEqual(h["gen_close45_layers"],["eco31","pricing47"])
        inv=self.h("tok-user","security","closeout45_inventory")
        self.assertTrue(inv["ok"],inv); self.assertEqual(inv["result"]["verdict"],"待补")
        self.assertTrue(inv["result"]["eco31_wired"]); self.assertFalse(inv["result"]["security38_wired"])
        self.assertIs(self.w.eco31.base,self.w.eco30)
        self.assertIs(self.w.survival_oversight_review47.p,self.w.survival_review_oversight46)
        self.assertIs(self.w.survival_oversight_review47.ops,self.w.survival_review_oversight46.ops)
    def test_eco31_pack_and_gate(self):
        pack=self.h("tok-user","eco_service","eco31_closure_pack")
        self.assertTrue(pack["ok"],pack); self.assertIn(pack["result"]["verdict"],("过","不过","待补"))
        self.assertIsNone(pack["result"]["amount"])
        un=self.h("tok-user","eco_service","eco31_unsupervised_scan_reviews")
        self.assertTrue(un["ok"],un); self.assertEqual(un["result"]["unsupervised"],[])
        bad=self.h("tok-admin","eco_service","eco31_supervise_scan_review",{"index":0,"evidence_hash":"e"*16})
        self.assertFalse(bad["ok"],bad)
        ub=self.h("tok-user","eco_service","eco31_checkpoint")
        self.assertFalse(ub["ok"])
    def test_pricing47_pack_pending(self):
        pack=self.h("tok-user","pricing","p47_oversight_review_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
        st=self.h("tok-user","pricing","p47_completion_review_status",{"month":"2026-12"})
        self.assertTrue(st["ok"],st)
        bad=self.h("tok-admin","pricing","p47_review_completion_oversight",{"month":"2026-12","task":"none","evidence_hash":"e"*16})
        self.assertFalse(bad["ok"],bad)
        ub=self.h("tok-user","pricing","p47_review_sla_oversight",{"evidence_hash":"e"*16})
        self.assertFalse(ub["ok"])
    def test_enforce_gate(self):
        on=self.h("tok-admin","security","set_enforce",{"on":True},confirm="tok-plat")
        self.assertTrue(on["ok"],on)
        denied=self.h("tok-user","pricing","p47_daily_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertFalse(denied["ok"],denied)
        denied2=self.h("tok-user","eco_service","eco31_closure_pack")
        self.assertFalse(denied2["ok"],denied2)
        inv=self.h("tok-user","security","closeout45_inventory")
        self.assertTrue(inv["ok"],inv); self.assertTrue(inv["result"]["security_enforce"])
    def test_checkpoint_audit_secret_idem(self):
        cp=self.h("tok-admin","pricing","p47_checkpoint"); self.assertTrue(cp["ok"],cp); self.assertTrue(cp["result"]["checkpoint"])
        ecp=self.h("tok-admin","eco_service","eco31_checkpoint"); self.assertTrue(ecp["ok"],ecp); self.assertTrue(ecp["result"]["checkpoint"])
        bad=self.h("tok-admin","pricing","p47_review_sla_oversight",{"evidence_hash":"e"*16,"api_key":"dummy-not-a-real-key"})
        self.assertFalse(bad["ok"],bad)
        f=self.h("tok-user","security","closeout45_inventory",{},idem="inv-1")
        a=self.h("tok-user","security","closeout45_inventory",{},idem="inv-1")
        self.assertTrue(f["ok"] and a["ok"]); self.assertEqual(f["result"]["verdict"],a["result"]["verdict"])
    def test_prior_layers_reachable(self):
        inv=self.h("tok-user","security","closeout44_inventory")
        self.assertTrue(inv["ok"],inv)
        pack=self.h("tok-user","pricing","p46_review_oversight_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
        eco=self.h("tok-user","eco_service","eco30_closure_pack")
        self.assertTrue(eco["ok"],eco)
if __name__=="__main__": unittest.main()
