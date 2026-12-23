import unittest
from wire_close42 import WireClose42
class WireClose42Test(unittest.TestCase):
    def setUp(self):
        self.w=WireClose42()
        for tok,actor,role in (("tok-user","alice","user"),("tok-admin","boss","admin"),("tok-plat","platform","platform")):
            self.w.register_token(tok,actor,role)
    def h(self,tok,organ,action,payload=None,idem=None,confirm=None):
        env={"token":tok,"organ":organ,"action":action,"payload":payload or {},"idempotency_key":idem}
        if confirm: env["confirm_token"]=confirm
        return self.w.handle(env)
    def test_health_inventory_shared(self):
        h=self.w.health()
        for k in ("eco30_wired","pricing44_wired","security36_wired","pricing43_wired","eco29_wired"): self.assertTrue(h[k],k)
        self.assertFalse(h["security37_wired"])
        self.assertEqual(h["gen_close42_layers"],["eco30","pricing44"])
        inv=self.h("tok-user","security","closeout42_inventory")
        self.assertTrue(inv["ok"],inv); self.assertEqual(inv["result"]["verdict"],"待补")
        self.assertFalse(inv["result"]["security37_wired"])
        self.assertIs(self.w.eco30.base,self.w.eco29)
        self.assertIs(self.w.survival_review_oversight44.p,self.w.survival_oversight_review43)
        self.assertIs(self.w.survival_review_oversight44.ops,self.w.survival_oversight_review43.ops)
    def test_eco30_pack_and_gates(self):
        pack=self.h("tok-user","eco_service","eco30_closure_pack")
        self.assertTrue(pack["ok"],pack)
        un=self.h("tok-user","eco_service","eco30_unreviewed_scan_supervisions")
        self.assertTrue(un["ok"],un); self.assertEqual(un["result"]["unreviewed"],[])
        bad=self.h("tok-admin","eco_service","eco30_review_scan_supervision",{"index":0,"evidence_hash":"e"*16})
        self.assertFalse(bad["ok"],bad)
        ub=self.h("tok-user","eco_service","eco30_supervise_dispute_review",{"month":"2026-12","evidence_hash":"e"*16})
        self.assertFalse(ub["ok"])
    def test_pricing44_pack_pending(self):
        pack=self.h("tok-user","pricing","p44_review_oversight_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
        st=self.h("tok-user","pricing","p44_completion_oversight_status",{"month":"2026-12"})
        self.assertTrue(st["ok"],st)
        bad=self.h("tok-admin","pricing","p44_oversee_completion_review",{"month":"2026-12","task":"none","evidence_hash":"e"*16})
        self.assertFalse(bad["ok"],bad)
        ub=self.h("tok-user","pricing","p44_oversee_sla_review",{"evidence_hash":"e"*16})
        self.assertFalse(ub["ok"])
    def test_enforce_gate(self):
        on=self.h("tok-admin","security","set_enforce",{"on":True},confirm="tok-plat")
        self.assertTrue(on["ok"],on)
        denied=self.h("tok-user","pricing","p44_daily_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertFalse(denied["ok"],denied)
        denied2=self.h("tok-user","eco_service","eco30_closure_pack")
        self.assertFalse(denied2["ok"],denied2)
        inv=self.h("tok-user","security","closeout42_inventory")
        self.assertTrue(inv["ok"],inv); self.assertTrue(inv["result"]["security_enforce"])
    def test_checkpoint_audit_secret_idem(self):
        for organ,action in (("pricing","p44_checkpoint"),("eco_service","eco30_checkpoint")):
            cp=self.h("tok-admin",organ,action); self.assertTrue(cp["ok"],(action,cp)); self.assertTrue(cp["result"]["checkpoint"])
        bad=self.h("tok-admin","pricing","p44_oversee_sla_review",{"evidence_hash":"e"*16,"api_key":"dummy-not-a-real-key"})
        self.assertFalse(bad["ok"],bad)
        f=self.h("tok-user","security","closeout42_inventory",{},idem="inv-1")
        a=self.h("tok-user","security","closeout42_inventory",{},idem="inv-1")
        self.assertTrue(f["ok"] and a["ok"]); self.assertEqual(f["result"]["verdict"],a["result"]["verdict"])
    def test_prior_layers_reachable(self):
        inv=self.h("tok-user","security","closeout41_inventory")
        self.assertTrue(inv["ok"],inv)
        pack=self.h("tok-user","pricing","p43_oversight_review_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
if __name__=="__main__": unittest.main()
