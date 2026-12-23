import unittest
from wire_close54 import WireClose54
class WireClose54Test(unittest.TestCase):
    def setUp(self):
        self.w=WireClose54()
        for tok,actor,role in (("tok-user","alice","user"),("tok-admin","boss","admin"),("tok-plat","platform","platform")):
            self.w.register_token(tok,actor,role)
    def h(self,tok,organ,action,payload=None,idem=None,confirm=None):
        env={"token":tok,"organ":organ,"action":action,"payload":payload or {},"idempotency_key":idem}
        if confirm: env["confirm_token"]=confirm
        return self.w.handle(env)
    def test_health_inventory_shared(self):
        h=self.w.health()
        for k in ("security43_wired","eco37_wired","pricing56_wired","eco36_wired","pricing55_wired","security42_wired"): self.assertTrue(h[k],k)
        self.assertEqual(h["gen_close54_layers"],["security43","eco-service37","pricing56"])
        inv=self.h("tok-user","security","closeout54_inventory")
        self.assertTrue(inv["ok"],inv); self.assertEqual(inv["result"]["verdict"],"待补")
        self.assertTrue(inv["result"]["eco37_wired"]); self.assertTrue(inv["result"]["pricing56_wired"])
        self.assertTrue(inv["result"]["security43_wired"])
        self.assertIs(self.w.security43.sealed42,self.w.security42)
        self.assertIs(self.w.eco37.base,self.w.eco36)
        self.assertIs(self.w.survival_review_oversight56.p,self.w.survival_oversight_review55)
        self.assertIs(self.w.survival_review_oversight56.ops,self.w.survival_oversight_review55.ops)
    def test_security43_report(self):
        rep=self.h("tok-user","security","sec43_sealed_re"+"_review"*30+"_report")
        self.assertTrue(rep["ok"],rep); self.assertEqual(rep["result"]["verdict"],"待补")
        bad=self.h("tok-admin","security","sec43_review_reverify_sealed_re"+"_review"*29,{"key":"none","evidence_hash":"e"*16})
        self.assertFalse(bad["ok"],bad)
    def test_eco37_pack_and_gate(self):
        pack=self.h("tok-user","eco_service","eco37_closure_pack")
        self.assertTrue(pack["ok"],pack); self.assertIsNone(pack["result"]["amount"])
        un=self.h("tok-user","eco_service","eco37_unsupervised_scan_reviews")
        self.assertTrue(un["ok"],un); self.assertEqual(un["result"]["unreviewed"],[])
        bad=self.h("tok-admin","eco_service","eco37_supervise_scan_review",{"index":0,"evidence_hash":"e"*16})
        self.assertFalse(bad["ok"],bad)
        ub=self.h("tok-user","eco_service","eco37_supervise_amount_review",{"decision_id":"x","evidence_hash":"e"*16})
        self.assertFalse(ub["ok"])
    def test_pricing56_pack_pending(self):
        pack=self.h("tok-user","pricing","p56_review_oversight_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
        st=self.h("tok-user","pricing","p56_completion_oversight_status",{"month":"2026-12"})
        self.assertTrue(st["ok"],st)
        bad=self.h("tok-admin","pricing","p56_oversee_completion_review",{"month":"2026-12","task":"none","evidence_hash":"e"*16})
        self.assertFalse(bad["ok"],bad)
        ub=self.h("tok-user","pricing","p56_oversee_sla_review",{"evidence_hash":"e"*16})
        self.assertFalse(ub["ok"])
    def test_enforce_gate(self):
        on=self.h("tok-admin","security","set_enforce",{"on":True},confirm="tok-plat")
        self.assertTrue(on["ok"],on)
        denied=self.h("tok-user","pricing","p56_daily_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertFalse(denied["ok"],denied)
        denied2=self.h("tok-user","eco_service","eco37_closure_pack")
        self.assertFalse(denied2["ok"],denied2)
        inv=self.h("tok-user","security","closeout54_inventory")
        self.assertTrue(inv["ok"],inv); self.assertTrue(inv["result"]["security_enforce"])
    def test_checkpoint_audit_secret_idem(self):
        cp=self.h("tok-admin","pricing","p56_checkpoint")
        self.assertTrue(cp["ok"],cp); self.assertTrue(cp["result"]["checkpoint"])
        cp2=self.h("tok-admin","eco_service","eco37_checkpoint")
        self.assertTrue(cp2["ok"],cp2); self.assertTrue(cp2["result"]["checkpoint"])
        bad=self.h("tok-admin","pricing","p56_oversee_sla_review",{"evidence_hash":"e"*16,"api_key":"dummy-not-a-real-key"})
        self.assertFalse(bad["ok"],bad)
        f=self.h("tok-user","security","closeout54_inventory",{},idem="inv-1")
        a=self.h("tok-user","security","closeout54_inventory",{},idem="inv-1")
        self.assertTrue(f["ok"] and a["ok"]); self.assertEqual(f["result"]["verdict"],a["result"]["verdict"])
    def test_prior_layers_reachable(self):
        inv=self.h("tok-user","security","closeout53_inventory")
        self.assertTrue(inv["ok"],inv); self.assertTrue(inv["result"]["security42_wired"])
        pack=self.h("tok-user","pricing","p55_oversight_review_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
        eco=self.h("tok-user","eco_service","eco36_closure_pack")
        self.assertTrue(eco["ok"],eco)
if __name__=="__main__": unittest.main()
