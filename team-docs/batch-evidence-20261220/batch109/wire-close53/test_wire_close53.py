import unittest
from wire_close53 import WireClose53
class WireClose53Test(unittest.TestCase):
    def setUp(self):
        self.w=WireClose53()
        for tok,actor,role in (("tok-user","alice","user"),("tok-admin","boss","admin"),("tok-plat","platform","platform")):
            self.w.register_token(tok,actor,role)
    def h(self,tok,organ,action,payload=None,idem=None,confirm=None):
        env={"token":tok,"organ":organ,"action":action,"payload":payload or {},"idempotency_key":idem}
        if confirm: env["confirm_token"]=confirm
        return self.w.handle(env)
    def test_health_inventory_shared(self):
        h=self.w.health()
        for k in ("security42_wired","eco36_wired","pricing55_wired","pricing54_wired","security41_wired","eco35_wired"): self.assertTrue(h[k],k)
        self.assertEqual(h["gen_close53_layers"],["security42","eco-service36","pricing55"])
        inv=self.h("tok-user","security","closeout53_inventory")
        self.assertTrue(inv["ok"],inv); self.assertEqual(inv["result"]["verdict"],"待补")
        self.assertTrue(inv["result"]["eco36_wired"]); self.assertTrue(inv["result"]["pricing55_wired"])
        self.assertTrue(inv["result"]["security42_wired"])
        self.assertIs(self.w.security42.sealed41,self.w.security41)
        self.assertIs(self.w.eco36.base,self.w.eco35)
        self.assertIs(self.w.survival_oversight_review55.p,self.w.survival_review_oversight54)
        self.assertIs(self.w.survival_oversight_review55.ops,self.w.survival_review_oversight54.ops)
    def test_security42_report(self):
        rep=self.h("tok-user","security","sec42_sealed_re"+"_review"*29+"_report")
        self.assertTrue(rep["ok"],rep); self.assertEqual(rep["result"]["verdict"],"待补")
        bad=self.h("tok-admin","security","sec42_review_reverify_sealed_re"+"_review"*28,{"key":"none","evidence_hash":"e"*16})
        self.assertFalse(bad["ok"],bad)
    def test_eco36_pack_and_gate(self):
        pack=self.h("tok-user","eco_service","eco36_closure_pack")
        self.assertTrue(pack["ok"],pack); self.assertIsNone(pack["result"]["amount"])
        un=self.h("tok-user","eco_service","eco36_unreviewed_scan_supervisions")
        self.assertTrue(un["ok"],un); self.assertEqual(un["result"]["unreviewed"],[])
        bad=self.h("tok-admin","eco_service","eco36_review_scan_supervision",{"index":0,"evidence_hash":"e"*16})
        self.assertFalse(bad["ok"],bad)
        ub=self.h("tok-user","eco_service","eco36_review_amount_supervision",{"decision_id":"x","evidence_hash":"e"*16})
        self.assertFalse(ub["ok"])
    def test_pricing55_pack_pending(self):
        pack=self.h("tok-user","pricing","p55_oversight_review_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
        st=self.h("tok-user","pricing","p55_completion_review_status",{"month":"2026-12"})
        self.assertTrue(st["ok"],st)
        bad=self.h("tok-admin","pricing","p55_review_completion_oversight",{"month":"2026-12","task":"none","evidence_hash":"e"*16})
        self.assertFalse(bad["ok"],bad)
        ub=self.h("tok-user","pricing","p55_review_sla_oversight",{"evidence_hash":"e"*16})
        self.assertFalse(ub["ok"])
    def test_enforce_gate(self):
        on=self.h("tok-admin","security","set_enforce",{"on":True},confirm="tok-plat")
        self.assertTrue(on["ok"],on)
        denied=self.h("tok-user","pricing","p55_daily_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertFalse(denied["ok"],denied)
        denied2=self.h("tok-user","eco_service","eco36_closure_pack")
        self.assertFalse(denied2["ok"],denied2)
        inv=self.h("tok-user","security","closeout53_inventory")
        self.assertTrue(inv["ok"],inv); self.assertTrue(inv["result"]["security_enforce"])
    def test_checkpoint_audit_secret_idem(self):
        cp=self.h("tok-admin","pricing","p55_checkpoint")
        self.assertTrue(cp["ok"],cp); self.assertTrue(cp["result"]["checkpoint"])
        cp2=self.h("tok-admin","eco_service","eco36_checkpoint")
        self.assertTrue(cp2["ok"],cp2); self.assertTrue(cp2["result"]["checkpoint"])
        bad=self.h("tok-admin","pricing","p55_review_sla_oversight",{"evidence_hash":"e"*16,"api_key":"dummy-not-a-real-key"})
        self.assertFalse(bad["ok"],bad)
        f=self.h("tok-user","security","closeout53_inventory",{},idem="inv-1")
        a=self.h("tok-user","security","closeout53_inventory",{},idem="inv-1")
        self.assertTrue(f["ok"] and a["ok"]); self.assertEqual(f["result"]["verdict"],a["result"]["verdict"])
    def test_prior_layers_reachable(self):
        inv=self.h("tok-user","security","closeout52_inventory")
        self.assertTrue(inv["ok"],inv); self.assertTrue(inv["result"]["pricing54_wired"])
        pack=self.h("tok-user","pricing","p54_review_oversight_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
        eco=self.h("tok-user","eco_service","eco35_closure_pack")
        self.assertTrue(eco["ok"],eco)
if __name__=="__main__": unittest.main()
