import unittest
from wire_close126 import WireClose126
class WireClose126Test(unittest.TestCase):
    def setUp(self):
        self.w=WireClose126()
        for tok,actor,role in (("tok-user","alice","user"),("tok-admin","boss","admin"),("tok-plat","platform","platform")):
            self.w.register_token(tok,actor,role)
    def h(self,tok,organ,action,payload=None,idem=None,confirm=None):
        env={"token":tok,"organ":organ,"action":action,"payload":payload or {},"idempotency_key":idem}
        if confirm: env["confirm_token"]=confirm
        return self.w.handle(env)
    def test_health_inventory_shared(self):
        h=self.w.health()
        self.assertTrue(h["pricing128_wired"]); self.assertTrue(h["eco91_wired"]); self.assertFalse(h["eco92_wired"]); self.assertTrue(h["security97_wired"])
        self.assertTrue(h["pricing127_wired"]); self.assertTrue(h["security96_wired"]); self.assertTrue(h["eco90_wired"])
        self.assertEqual(h["gen_close126_layers"],["eco91","security97","pricing128"])
        inv=self.h("tok-user","security","closeout126_inventory")
        self.assertTrue(inv["ok"],inv); self.assertEqual(inv["result"]["verdict"],"待补")
        self.assertTrue(inv["result"]["pricing128_wired"]); self.assertTrue(inv["result"]["eco91_wired"]); self.assertFalse(inv["result"]["eco92_wired"]); self.assertTrue(inv["result"]["security97_wired"])
        self.assertIn("eco_service84",inv["result"]["eco_module_audit"])
        # 历代 eco 错位核模块名: 89/90/91 逐代对平
        self.assertEqual(type(self.w.eco89).__module__,"eco_service89")
        self.assertEqual(type(self.w.eco90).__module__,"eco_service90")
        self.assertEqual(type(self.w.eco91).__module__,"eco_service91")
        self.assertIs(self.w.eco91.base,self.w.eco90)
        self.assertIs(self.w.eco90.base,self.w.eco89)
        self.assertIs(self.w.eco89.base,self.w.eco88)
        self.assertIs(self.w.survival_review_oversight128.p,self.w.survival_oversight_review127)
        self.assertIs(self.w.survival_review_oversight128.ops,self.w.survival_oversight_review127.ops)
        self.assertIs(self.w.security97.sealed96,self.w.security96)
        self.assertIs(self.w.security97.guard,self.w.security96.guard)
    def test_packs_reports(self):
        pack=self.h("tok-user","pricing","p128_review_oversight_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
        st=self.h("tok-user","pricing","p128_completion_oversight_status",{"month":"2026-12"})
        self.assertTrue(st["ok"],st)
        ub=self.h("tok-user","pricing","p128_oversee_sla_review",{"evidence_hash":"e"*16})
        self.assertFalse(ub["ok"])
        from wire_close126 import _R
        rep=self.h("tok-user","security","sec97_sealed_re"+_R+"_report")
        self.assertTrue(rep["ok"],rep)
        un=self.h("tok-user","eco_service","eco91_unsupervised_scan_reviews")
        self.assertTrue(un["ok"],un)
        cp=self.h("tok-user","eco_service","eco91_closure_pack")
        self.assertTrue(cp["ok"],cp); self.assertEqual(cp["result"]["verdict"],"待补")
    def test_enforce_gate(self):
        on=self.h("tok-admin","security","set_enforce",{"on":True},confirm="tok-plat")
        self.assertTrue(on["ok"],on)
        denied=self.h("tok-user","pricing","p128_daily_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertFalse(denied["ok"],denied)
        denied2=self.h("tok-user","eco_service","eco91_closure_pack")
        self.assertFalse(denied2["ok"],denied2)
        inv=self.h("tok-user","security","closeout126_inventory")
        self.assertTrue(inv["ok"],inv); self.assertTrue(inv["result"]["security_enforce"])
    def test_checkpoint_secret_idem(self):
        cp=self.h("tok-admin","pricing","p128_checkpoint")
        self.assertTrue(cp["ok"],cp); self.assertTrue(cp["result"]["checkpoint"])
        cp2=self.h("tok-admin","eco_service","eco91_checkpoint")
        self.assertTrue(cp2["ok"],cp2); self.assertTrue(cp2["result"]["checkpoint"])
        cp3=self.h("tok-admin","security","sec97_checkpoint")
        self.assertTrue(cp3["ok"],cp3); self.assertTrue(cp3["result"]["checkpoint"])
        bad=self.h("tok-admin","pricing","p128_oversee_sla_review",{"evidence_hash":"e"*16,"api_key":"dummy-not-a-real-key"})
        self.assertFalse(bad["ok"],bad)
        f=self.h("tok-user","security","closeout126_inventory",{},idem="inv-1")
        a=self.h("tok-user","security","closeout126_inventory",{},idem="inv-1")
        self.assertTrue(f["ok"] and a["ok"]); self.assertEqual(f["result"]["verdict"],a["result"]["verdict"])
    def test_prior_layers_reachable(self):
        inv=self.h("tok-user","security","closeout125_inventory")
        self.assertTrue(inv["ok"],inv); self.assertTrue(inv["result"]["pricing127_wired"])
        pack=self.h("tok-user","pricing","p127_oversight_review_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
        un=self.h("tok-user","eco_service","eco90_unreviewed_scan_supervisions")
        self.assertTrue(un["ok"],un)
if __name__=="__main__": unittest.main()
