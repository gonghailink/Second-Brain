import unittest
from wire_close31 import WireClose31
class WireClose31Test(unittest.TestCase):
    def setUp(self):
        self.w=WireClose31()
        for tok,actor,role in (("tok-user","alice","user"),("tok-admin","boss","admin"),("tok-plat","platform","platform")):
            self.w.register_token(tok,actor,role)
    def h(self,tok,organ,action,payload=None,idem=None,confirm=None):
        env={"token":tok,"organ":organ,"action":action,"payload":payload or {},"idempotency_key":idem}
        if confirm: env["confirm_token"]=confirm
        return self.w.handle(env)
    def test_health_inventory_shared(self):
        h=self.w.health()
        for k in ("eco25_wired","security27_wired","pricing33_wired","eco24_wired","security26_wired","pricing32_wired"): self.assertTrue(h[k],k)
        self.assertEqual(h["gen_close31_layers"],["eco25","security27","pricing33"])
        inv=self.h("tok-user","security","closeout31_inventory")
        self.assertTrue(inv["ok"],inv); self.assertEqual(inv["result"]["verdict"],"待补")
        self.assertTrue(inv["result"]["eco25_wired"])
        self.assertIs(self.w.eco25.base,self.w.eco24)
        self.assertIs(self.w.security27.sealed26,self.w.security26)
        self.assertIs(self.w.security27.guard,self.w.security26.guard)
        self.assertIs(self.w.survival_oversight_review33.p,self.w.survival_review_oversight32)
        self.assertIs(self.w.survival_oversight_review33.ops,self.w.survival_review_oversight32.ops)
    def test_eco25_pack_pending(self):
        pack=self.h("tok-user","eco_service","eco25_closure_pack")
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补"); self.assertIsNone(pack["result"]["amount"])
        un=self.h("tok-user","eco_service","eco25_unsupervised_scan_reviews"); self.assertTrue(un["ok"],un)
        bad=self.h("tok-admin","eco_service","eco25_supervise_scan_review",{"index":0,"evidence_hash":"e"*16}); self.assertFalse(bad["ok"],bad)
        ub=self.h("tok-user","eco_service","eco25_supervise_scan_review",{"index":0,"evidence_hash":"e"*16}); self.assertFalse(ub["ok"])
    def test_security27_report_pending(self):
        rep=self.h("tok-user","security","sec27_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_report")
        self.assertTrue(rep["ok"],rep); self.assertEqual(rep["result"]["verdict"],"待补")
        bad=self.h("tok-admin","security","sec27_review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review",{"key":"none","evidence_hash":"e"*16})
        self.assertFalse(bad["ok"],bad)
        ub=self.h("tok-user","security","sec27_review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review",{"key":"none","evidence_hash":"e"*16})
        self.assertFalse(ub["ok"])
    def test_pricing33_pack_pending(self):
        pack=self.h("tok-user","pricing","p33_oversight_review_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
        st=self.h("tok-user","pricing","p33_completion_review_status",{"month":"2026-12"})
        self.assertTrue(st["ok"],st)
        bad=self.h("tok-admin","pricing","p33_review_completion_oversight",{"month":"2026-12","task":"none","evidence_hash":"e"*16})
        self.assertFalse(bad["ok"],bad)
        ub=self.h("tok-user","pricing","p33_review_sla_oversight",{"evidence_hash":"e"*16})
        self.assertFalse(ub["ok"])
    def test_enforce_gate(self):
        on=self.h("tok-admin","security","set_enforce",{"on":True},confirm="tok-plat")
        self.assertTrue(on["ok"],on)
        for organ,action,payload in (("eco_service","eco25_closure_pack",{}),("pricing","p33_daily_pack",{"today":"2026-12-20","month":"2026-12"})):
            denied=self.h("tok-user",organ,action,payload); self.assertFalse(denied["ok"],(organ,denied))
        denied=self.h("tok-user","pricing","p33_daily_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertFalse(denied["ok"],denied)
        inv=self.h("tok-user","security","closeout31_inventory")
        self.assertTrue(inv["ok"],inv); self.assertTrue(inv["result"]["security_enforce"])
        rep=self.h("tok-user","security","sec27_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_report")
        self.assertTrue(rep["ok"],rep)
    def test_checkpoint_audit_secret_idem(self):
        for organ,action in (("eco_service","eco25_checkpoint"),("pricing","p33_checkpoint"),("security","sec27_checkpoint")):
            cp=self.h("tok-admin",organ,action); self.assertTrue(cp["ok"],(action,cp)); self.assertTrue(cp["result"]["checkpoint"])
        bad=self.h("tok-admin","pricing","p33_review_sla_oversight",{"evidence_hash":"e"*16,"api_key":"dummy-not-a-real-key"})
        self.assertFalse(bad["ok"],bad)
        f=self.h("tok-user","security","closeout31_inventory",{},idem="inv-1")
        a=self.h("tok-user","security","closeout31_inventory",{},idem="inv-1")
        self.assertTrue(f["ok"] and a["ok"]); self.assertEqual(f["result"]["verdict"],a["result"]["verdict"])
    def test_prior_layers_reachable(self):
        inv=self.h("tok-user","security","closeout30_inventory")
        self.assertTrue(inv["ok"],inv)
        pack=self.h("tok-user","eco_service","eco24_closure_pack")
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
if __name__=="__main__": unittest.main()
