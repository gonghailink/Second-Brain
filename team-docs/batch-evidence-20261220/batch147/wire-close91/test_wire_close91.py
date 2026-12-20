import unittest
from wire_close91 import WireClose91
class WireClose91Test(unittest.TestCase):
    def setUp(self):
        self.w=WireClose91()
        for tok,actor,role in (("tok-user","alice","user"),("tok-admin","boss","admin"),("tok-plat","platform","platform")):
            self.w.register_token(tok,actor,role)
    def h(self,tok,organ,action,payload=None,idem=None,confirm=None):
        env={"token":tok,"organ":organ,"action":action,"payload":payload or {},"idempotency_key":idem}
        if confirm: env["confirm_token"]=confirm
        return self.w.handle(env)
    def test_health_inventory_shared(self):
        h=self.w.health()
        self.assertTrue(h["eco55_wired"]); self.assertTrue(h["security62_wired"]); self.assertTrue(h["pricing93_wired"])
        self.assertFalse(h["eco56_wired"]); self.assertFalse(h["security63_wired"])
        self.assertTrue(h["eco54_wired"]); self.assertTrue(h["pricing92_wired"])
        self.assertEqual(h["gen_close91_layers"],["eco-service55","security62","pricing93"])
        inv=self.h("tok-user","security","closeout91_inventory")
        self.assertTrue(inv["ok"],inv); self.assertEqual(inv["result"]["verdict"],"待补")
        self.assertTrue(inv["result"]["eco55_wired"]); self.assertTrue(inv["result"]["security62_wired"]); self.assertTrue(inv["result"]["pricing93_wired"])
        self.assertFalse(inv["result"]["eco56_wired"]); self.assertFalse(inv["result"]["security63_wired"])
        self.assertIs(self.w.eco55.base,self.w.eco54)
        self.assertIs(self.w.security62.sealed61,self.w.security61)
        self.assertIs(self.w.survival_oversight_review93.p,self.w.survival_review_oversight92)
        self.assertIs(self.w.survival_oversight_review93.ops,self.w.survival_review_oversight92.ops)
    def test_packs_reports(self):
        pack=self.h("tok-user","pricing","p93_oversight_review_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
        st=self.h("tok-user","pricing","p93_completion_review_status",{"month":"2026-12"})
        self.assertTrue(st["ok"],st)
        ub=self.h("tok-user","pricing","p93_review_sla_oversight",{"evidence_hash":"e"*16})
        self.assertFalse(ub["ok"])
        un=self.h("tok-user","eco_service","eco55_unsupervised_scan_reviews")
        self.assertTrue(un["ok"],un)
        cp=self.h("tok-user","eco_service","eco55_closure_pack")
        self.assertTrue(cp["ok"],cp)
        from wire_close91 import _R
        rep=self.h("tok-user","security","sec62_sealed_re"+_R+"_report")
        self.assertTrue(rep["ok"],rep)
    def test_enforce_gate(self):
        on=self.h("tok-admin","security","set_enforce",{"on":True},confirm="tok-plat")
        self.assertTrue(on["ok"],on)
        denied=self.h("tok-user","pricing","p93_daily_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertFalse(denied["ok"],denied)
        denied2=self.h("tok-user","eco_service","eco55_closure_pack")
        self.assertFalse(denied2["ok"],denied2)
        inv=self.h("tok-user","security","closeout91_inventory")
        self.assertTrue(inv["ok"],inv); self.assertTrue(inv["result"]["security_enforce"])
    def test_checkpoint_secret_idem(self):
        cp=self.h("tok-admin","pricing","p93_checkpoint")
        self.assertTrue(cp["ok"],cp); self.assertTrue(cp["result"]["checkpoint"])
        cp2=self.h("tok-admin","eco_service","eco55_checkpoint")
        self.assertTrue(cp2["ok"],cp2); self.assertTrue(cp2["result"]["checkpoint"])
        cp3=self.h("tok-admin","security","sec62_checkpoint")
        self.assertTrue(cp3["ok"],cp3); self.assertTrue(cp3["result"]["checkpoint"])
        bad=self.h("tok-admin","pricing","p93_review_sla_oversight",{"evidence_hash":"e"*16,"api_key":"dummy-not-a-real-key"})
        self.assertFalse(bad["ok"],bad)
        f=self.h("tok-user","security","closeout91_inventory",{},idem="inv-1")
        a=self.h("tok-user","security","closeout91_inventory",{},idem="inv-1")
        self.assertTrue(f["ok"] and a["ok"]); self.assertEqual(f["result"]["verdict"],a["result"]["verdict"])
    def test_prior_layers_reachable(self):
        inv=self.h("tok-user","security","closeout90_inventory")
        self.assertTrue(inv["ok"],inv); self.assertTrue(inv["result"]["pricing92_wired"])
        pack=self.h("tok-user","pricing","p92_review_oversight_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
if __name__=="__main__": unittest.main()
