import unittest
from wire_close124 import WireClose124
class WireClose124Test(unittest.TestCase):
    def setUp(self):
        self.w=WireClose124()
        for tok,actor,role in (("tok-user","alice","user"),("tok-admin","boss","admin"),("tok-plat","platform","platform")):
            self.w.register_token(tok,actor,role)
    def h(self,tok,organ,action,payload=None,idem=None,confirm=None):
        env={"token":tok,"organ":organ,"action":action,"payload":payload or {},"idempotency_key":idem}
        if confirm: env["confirm_token"]=confirm
        return self.w.handle(env)
    def test_health_inventory_shared(self):
        h=self.w.health()
        self.assertTrue(h["pricing126_wired"]); self.assertTrue(h["eco89_wired"]); self.assertFalse(h["eco90_wired"]); self.assertTrue(h["security95_wired"])
        self.assertTrue(h["pricing125_wired"]); self.assertTrue(h["security94_wired"]); self.assertTrue(h["eco88_wired"])
        self.assertEqual(h["gen_close124_layers"],["eco89","security95","pricing126"])
        inv=self.h("tok-user","security","closeout124_inventory")
        self.assertTrue(inv["ok"],inv); self.assertEqual(inv["result"]["verdict"],"待补")
        self.assertTrue(inv["result"]["pricing126_wired"]); self.assertTrue(inv["result"]["eco89_wired"]); self.assertFalse(inv["result"]["eco90_wired"]); self.assertTrue(inv["result"]["security95_wired"])
        self.assertIn("eco_service84",inv["result"]["eco_module_audit"])
        # 历代 eco 错位核模块名: 87/88/89 逐代对平
        self.assertEqual(type(self.w.eco87).__module__,"eco_service87")
        self.assertEqual(type(self.w.eco88).__module__,"eco_service88")
        self.assertEqual(type(self.w.eco89).__module__,"eco_service89")
        self.assertIs(self.w.eco89.base,self.w.eco88)
        self.assertIs(self.w.eco88.base,self.w.eco87)
        self.assertIs(self.w.eco87.base,self.w.eco86)
        self.assertIs(self.w.survival_review_oversight126.p,self.w.survival_oversight_review125)
        self.assertIs(self.w.survival_review_oversight126.ops,self.w.survival_oversight_review125.ops)
        self.assertIs(self.w.security95.sealed94,self.w.security94)
        self.assertIs(self.w.security95.guard,self.w.security94.guard)
    def test_packs_reports(self):
        pack=self.h("tok-user","pricing","p126_review_oversight_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
        st=self.h("tok-user","pricing","p126_completion_oversight_status",{"month":"2026-12"})
        self.assertTrue(st["ok"],st)
        ub=self.h("tok-user","pricing","p126_oversee_sla_review",{"evidence_hash":"e"*16})
        self.assertFalse(ub["ok"])
        from wire_close124 import _R
        rep=self.h("tok-user","security","sec95_sealed_re"+_R+"_report")
        self.assertTrue(rep["ok"],rep)
        un=self.h("tok-user","eco_service","eco89_unsupervised_scan_reviews")
        self.assertTrue(un["ok"],un)
        cp=self.h("tok-user","eco_service","eco89_closure_pack")
        self.assertTrue(cp["ok"],cp); self.assertEqual(cp["result"]["verdict"],"待补")
    def test_enforce_gate(self):
        on=self.h("tok-admin","security","set_enforce",{"on":True},confirm="tok-plat")
        self.assertTrue(on["ok"],on)
        denied=self.h("tok-user","pricing","p126_daily_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertFalse(denied["ok"],denied)
        denied2=self.h("tok-user","eco_service","eco89_closure_pack")
        self.assertFalse(denied2["ok"],denied2)
        inv=self.h("tok-user","security","closeout124_inventory")
        self.assertTrue(inv["ok"],inv); self.assertTrue(inv["result"]["security_enforce"])
    def test_checkpoint_secret_idem(self):
        cp=self.h("tok-admin","pricing","p126_checkpoint")
        self.assertTrue(cp["ok"],cp); self.assertTrue(cp["result"]["checkpoint"])
        cp2=self.h("tok-admin","eco_service","eco89_checkpoint")
        self.assertTrue(cp2["ok"],cp2); self.assertTrue(cp2["result"]["checkpoint"])
        cp3=self.h("tok-admin","security","sec95_checkpoint")
        self.assertTrue(cp3["ok"],cp3); self.assertTrue(cp3["result"]["checkpoint"])
        bad=self.h("tok-admin","pricing","p126_oversee_sla_review",{"evidence_hash":"e"*16,"api_key":"dummy-not-a-real-key"})
        self.assertFalse(bad["ok"],bad)
        f=self.h("tok-user","security","closeout124_inventory",{},idem="inv-1")
        a=self.h("tok-user","security","closeout124_inventory",{},idem="inv-1")
        self.assertTrue(f["ok"] and a["ok"]); self.assertEqual(f["result"]["verdict"],a["result"]["verdict"])
    def test_prior_layers_reachable(self):
        inv=self.h("tok-user","security","closeout123_inventory")
        self.assertTrue(inv["ok"],inv); self.assertTrue(inv["result"]["pricing125_wired"])
        pack=self.h("tok-user","pricing","p125_oversight_review_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
        un=self.h("tok-user","eco_service","eco88_unreviewed_scan_supervisions")
        self.assertTrue(un["ok"],un)
if __name__=="__main__": unittest.main()
