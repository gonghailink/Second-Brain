import unittest
from wire_close93 import WireClose93
class WireClose93Test(unittest.TestCase):
    def setUp(self):
        self.w=WireClose93()
        for tok,actor,role in (("tok-user","alice","user"),("tok-admin","boss","admin"),("tok-plat","platform","platform")):
            self.w.register_token(tok,actor,role)
    def h(self,tok,organ,action,payload=None,idem=None,confirm=None):
        env={"token":tok,"organ":organ,"action":action,"payload":payload or {},"idempotency_key":idem}
        if confirm: env["confirm_token"]=confirm
        return self.w.handle(env)
    def test_health_inventory_shared(self):
        h=self.w.health()
        self.assertTrue(h["pricing95_wired"]); self.assertTrue(h["eco57_wired"]); self.assertTrue(h["security64_wired"])
        self.assertFalse(h["eco58_wired"]); self.assertFalse(h["security65_wired"])
        self.assertTrue(h["pricing94_wired"]); self.assertTrue(h["eco56_wired"]); self.assertTrue(h["security63_wired"])
        self.assertEqual(h["gen_close93_layers"],["eco-service57","security64","pricing95"])
        inv=self.h("tok-user","security","closeout93_inventory")
        self.assertTrue(inv["ok"],inv); self.assertEqual(inv["result"]["verdict"],"待补")
        self.assertTrue(inv["result"]["pricing95_wired"]); self.assertTrue(inv["result"]["eco57_wired"]); self.assertTrue(inv["result"]["security64_wired"])
        self.assertFalse(inv["result"]["eco58_wired"]); self.assertFalse(inv["result"]["security65_wired"])
        self.assertIs(self.w.survival_oversight_review95.p,self.w.survival_review_oversight94)
        self.assertIs(self.w.survival_oversight_review95.ops,self.w.survival_review_oversight94.ops)
        self.assertIs(self.w.security64.sealed63,self.w.security63)
        self.assertIs(self.w.eco57.base,self.w.eco56)
    def test_packs_reports(self):
        pack=self.h("tok-user","pricing","p95_oversight_review_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
        st=self.h("tok-user","pricing","p95_completion_review_status",{"month":"2026-12"})
        self.assertTrue(st["ok"],st)
        ub=self.h("tok-user","pricing","p95_review_sla_oversight",{"evidence_hash":"e"*16})
        self.assertFalse(ub["ok"])
        from wire_close93 import _R
        rep=self.h("tok-user","security","sec64_sealed_re"+_R+"_report")
        self.assertTrue(rep["ok"],rep)
        un=self.h("tok-user","eco_service","eco57_unsupervised_scan_reviews")
        self.assertTrue(un["ok"],un)
        cp=self.h("tok-user","eco_service","eco57_closure_pack")
        self.assertTrue(cp["ok"],cp)
    def test_enforce_gate(self):
        on=self.h("tok-admin","security","set_enforce",{"on":True},confirm="tok-plat")
        self.assertTrue(on["ok"],on)
        denied=self.h("tok-user","pricing","p95_daily_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertFalse(denied["ok"],denied)
        denied2=self.h("tok-user","eco_service","eco57_closure_pack")
        self.assertFalse(denied2["ok"],denied2)
        inv=self.h("tok-user","security","closeout93_inventory")
        self.assertTrue(inv["ok"],inv); self.assertTrue(inv["result"]["security_enforce"])
    def test_checkpoint_secret_idem(self):
        cp=self.h("tok-admin","pricing","p95_checkpoint")
        self.assertTrue(cp["ok"],cp); self.assertTrue(cp["result"]["checkpoint"])
        cp3=self.h("tok-admin","security","sec64_checkpoint")
        self.assertTrue(cp3["ok"],cp3); self.assertTrue(cp3["result"]["checkpoint"])
        cp2=self.h("tok-admin","eco_service","eco57_checkpoint")
        self.assertTrue(cp2["ok"],cp2); self.assertTrue(cp2["result"]["checkpoint"])
        bad=self.h("tok-admin","pricing","p95_review_sla_oversight",{"evidence_hash":"e"*16,"api_key":"dummy-not-a-real-key"})
        self.assertFalse(bad["ok"],bad)
        f=self.h("tok-user","security","closeout93_inventory",{},idem="inv-1")
        a=self.h("tok-user","security","closeout93_inventory",{},idem="inv-1")
        self.assertTrue(f["ok"] and a["ok"]); self.assertEqual(f["result"]["verdict"],a["result"]["verdict"])
    def test_prior_layers_reachable(self):
        inv=self.h("tok-user","security","closeout92_inventory")
        self.assertTrue(inv["ok"],inv); self.assertTrue(inv["result"]["pricing94_wired"])
        pack=self.h("tok-user","pricing","p94_review_oversight_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
if __name__=="__main__": unittest.main()
