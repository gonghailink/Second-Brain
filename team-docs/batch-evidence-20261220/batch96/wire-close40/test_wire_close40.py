import unittest
from wire_close40 import WireClose40
class WireClose40Test(unittest.TestCase):
    def setUp(self):
        self.w=WireClose40()
        for tok,actor,role in (("tok-user","alice","user"),("tok-admin","boss","admin"),("tok-plat","platform","platform")):
            self.w.register_token(tok,actor,role)
    def h(self,tok,organ,action,payload=None,idem=None,confirm=None):
        env={"token":tok,"organ":organ,"action":action,"payload":payload or {},"idempotency_key":idem}
        if confirm: env["confirm_token"]=confirm
        return self.w.handle(env)
    def test_health_inventory_shared(self):
        h=self.w.health()
        for k in ("eco29_wired","pricing42_wired","security35_wired","pricing41_wired","eco28_wired"): self.assertTrue(h[k],k)
        self.assertFalse(h["security36_wired"])
        self.assertEqual(h["gen_close40_layers"],["eco29","pricing42"])
        inv=self.h("tok-user","security","closeout40_inventory")
        self.assertTrue(inv["ok"],inv); self.assertEqual(inv["result"]["verdict"],"待补")
        self.assertFalse(inv["result"]["security36_wired"])
        self.assertIs(self.w.eco29.base,self.w.eco28)
        self.assertIs(self.w.survival_review_oversight42.p,self.w.survival_oversight_review41)
        self.assertIs(self.w.survival_review_oversight42.ops,self.w.survival_oversight_review41.ops)
    def test_eco29_pack_pending(self):
        pack=self.h("tok-user","eco_service","eco29_closure_pack")
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
        un=self.h("tok-user","eco_service","eco29_unsupervised_scan_reviews")
        self.assertTrue(un["ok"],un)
        bad=self.h("tok-admin","eco_service","eco29_supervise_scan_review",{"index":0,"evidence_hash":"e"*16})
        self.assertFalse(bad["ok"],bad)
        ub=self.h("tok-user","eco_service","eco29_supervise_scan_review",{"index":0,"evidence_hash":"e"*16})
        self.assertFalse(ub["ok"])
    def test_pricing42_pack_pending(self):
        pack=self.h("tok-user","pricing","p42_review_oversight_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
        st=self.h("tok-user","pricing","p42_completion_oversight_status",{"month":"2026-12"})
        self.assertTrue(st["ok"],st)
        bad=self.h("tok-admin","pricing","p42_oversee_completion_review",{"month":"2026-12","task":"none","evidence_hash":"e"*16})
        self.assertFalse(bad["ok"],bad)
        ub=self.h("tok-user","pricing","p42_oversee_sla_review",{"evidence_hash":"e"*16})
        self.assertFalse(ub["ok"])
    def test_enforce_gate(self):
        on=self.h("tok-admin","security","set_enforce",{"on":True},confirm="tok-plat")
        self.assertTrue(on["ok"],on)
        denied=self.h("tok-user","pricing","p42_daily_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertFalse(denied["ok"],denied)
        denied2=self.h("tok-user","eco_service","eco29_closure_pack")
        self.assertFalse(denied2["ok"],denied2)
        inv=self.h("tok-user","security","closeout40_inventory")
        self.assertTrue(inv["ok"],inv); self.assertTrue(inv["result"]["security_enforce"])
    def test_checkpoint_audit_secret_idem(self):
        for organ,action in (("pricing","p42_checkpoint"),("eco_service","eco29_checkpoint")):
            cp=self.h("tok-admin",organ,action); self.assertTrue(cp["ok"],(action,cp)); self.assertTrue(cp["result"]["checkpoint"])
        bad=self.h("tok-admin","pricing","p42_oversee_sla_review",{"evidence_hash":"e"*16,"api_key":"dummy-not-a-real-key"})
        self.assertFalse(bad["ok"],bad)
        f=self.h("tok-user","security","closeout40_inventory",{},idem="inv-1")
        a=self.h("tok-user","security","closeout40_inventory",{},idem="inv-1")
        self.assertTrue(f["ok"] and a["ok"]); self.assertEqual(f["result"]["verdict"],a["result"]["verdict"])
    def test_prior_layers_reachable(self):
        inv=self.h("tok-user","security","closeout39_inventory")
        self.assertTrue(inv["ok"],inv)
        pack=self.h("tok-user","pricing","p41_oversight_review_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
if __name__=="__main__": unittest.main()
