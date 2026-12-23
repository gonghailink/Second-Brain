import unittest
from wire_close103 import WireClose103
class WireClose103Test(unittest.TestCase):
    def setUp(self):
        self.w=WireClose103()
        for tok,actor,role in (("tok-user","alice","user"),("tok-admin","boss","admin"),("tok-plat","platform","platform")):
            self.w.register_token(tok,actor,role)
    def h(self,tok,organ,action,payload=None,idem=None,confirm=None):
        env={"token":tok,"organ":organ,"action":action,"payload":payload or {},"idempotency_key":idem}
        if confirm: env["confirm_token"]=confirm
        return self.w.handle(env)
    def test_health_inventory_shared(self):
        h=self.w.health()
        self.assertTrue(h["pricing105_wired"]); self.assertTrue(h["eco69_wired"]); self.assertFalse(h["eco70_wired"]); self.assertTrue(h["security74_wired"])
        self.assertTrue(h["pricing104_wired"]); self.assertTrue(h["eco68_wired"]); self.assertTrue(h["security73_wired"])
        self.assertEqual(h["gen_close103_layers"],["eco-service69","security74","pricing105"])
        inv=self.h("tok-user","security","closeout103_inventory")
        self.assertTrue(inv["ok"],inv); self.assertEqual(inv["result"]["verdict"],"待补")
        self.assertTrue(inv["result"]["pricing105_wired"]); self.assertTrue(inv["result"]["eco69_wired"]); self.assertFalse(inv["result"]["eco70_wired"]); self.assertTrue(inv["result"]["security74_wired"])
        self.assertIs(self.w.survival_oversight_review105.p,self.w.survival_review_oversight104)
        self.assertIs(self.w.survival_oversight_review105.ops,self.w.survival_review_oversight104.ops)
        self.assertIs(self.w.eco69.base,self.w.eco68)
        self.assertIs(self.w.security74.sealed73,self.w.security73)
        self.assertIs(self.w.security74.guard,self.w.security73.guard)
    def test_packs_reports(self):
        pack=self.h("tok-user","pricing","p105_oversight_review_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
        st=self.h("tok-user","pricing","p105_completion_review_status",{"month":"2026-12"})
        self.assertTrue(st["ok"],st)
        ub=self.h("tok-user","pricing","p105_review_sla_oversight",{"evidence_hash":"e"*16})
        self.assertFalse(ub["ok"])
        from wire_close103 import _R
        rep=self.h("tok-user","security","sec74_sealed_re"+_R+"_report")
        self.assertTrue(rep["ok"],rep)
        un=self.h("tok-user","eco_service","eco69_unsupervised_scan_reviews")
        self.assertTrue(un["ok"],un)
        cp69=self.h("tok-user","eco_service","eco69_closure_pack")
        self.assertTrue(cp69["ok"],cp69)
    def test_enforce_gate(self):
        on=self.h("tok-admin","security","set_enforce",{"on":True},confirm="tok-plat")
        self.assertTrue(on["ok"],on)
        denied=self.h("tok-user","pricing","p105_daily_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertFalse(denied["ok"],denied)
        denied2=self.h("tok-user","eco_service","eco69_closure_pack")
        self.assertFalse(denied2["ok"],denied2)
        inv=self.h("tok-user","security","closeout103_inventory")
        self.assertTrue(inv["ok"],inv); self.assertTrue(inv["result"]["security_enforce"])
    def test_checkpoint_secret_idem(self):
        cp=self.h("tok-admin","pricing","p105_checkpoint")
        self.assertTrue(cp["ok"],cp); self.assertTrue(cp["result"]["checkpoint"])
        cp2=self.h("tok-admin","eco_service","eco69_checkpoint")
        self.assertTrue(cp2["ok"],cp2); self.assertTrue(cp2["result"]["checkpoint"])
        cp3=self.h("tok-admin","security","sec74_checkpoint")
        self.assertTrue(cp3["ok"],cp3); self.assertTrue(cp3["result"]["checkpoint"])
        bad=self.h("tok-admin","pricing","p105_review_sla_oversight",{"evidence_hash":"e"*16,"api_key":"dummy-not-a-real-key"})
        self.assertFalse(bad["ok"],bad)
        f=self.h("tok-user","security","closeout103_inventory",{},idem="inv-1")
        a=self.h("tok-user","security","closeout103_inventory",{},idem="inv-1")
        self.assertTrue(f["ok"] and a["ok"]); self.assertEqual(f["result"]["verdict"],a["result"]["verdict"])
    def test_prior_layers_reachable(self):
        inv=self.h("tok-user","security","closeout102_inventory")
        self.assertTrue(inv["ok"],inv); self.assertTrue(inv["result"]["pricing104_wired"])
        pack=self.h("tok-user","pricing","p104_review_oversight_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
if __name__=="__main__": unittest.main()
