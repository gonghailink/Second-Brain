import unittest
from wire_close49 import WireClose49, SEC40_ACTIONS
class WireClose49Test(unittest.TestCase):
    def setUp(self):
        self.w=WireClose49()
        for tok,actor,role in (("tok-user","alice","user"),("tok-admin","boss","admin"),("tok-plat","platform","platform")):
            self.w.register_token(tok,actor,role)
    def h(self,tok,organ,action,payload=None,idem=None,confirm=None):
        env={"token":tok,"organ":organ,"action":action,"payload":payload or {},"idempotency_key":idem}
        if confirm: env["confirm_token"]=confirm
        return self.w.handle(env)
    def test_health_inventory_shared(self):
        h=self.w.health()
        for k in ("security40_wired","pricing51_wired","eco33_wired","pricing50_wired","security39_wired"): self.assertTrue(h[k],k)
        self.assertFalse(h["eco34_wired"])
        self.assertEqual(h["gen_close49_layers"],["security40","pricing51"])
        inv=self.h("tok-user","security","closeout49_inventory")
        self.assertTrue(inv["ok"],inv); self.assertEqual(inv["result"]["verdict"],"待补")
        self.assertTrue(inv["result"]["security40_wired"]); self.assertFalse(inv["result"]["eco34_wired"])
        self.assertIs(self.w.security40.sealed39,self.w.security39)
        self.assertIs(self.w.survival_oversight_review51.p,self.w.survival_review_oversight50)
    def test_security40_report_and_gate(self):
        rep=self.h("tok-user","security",SEC40_ACTIONS[4])
        self.assertTrue(rep["ok"],rep); self.assertEqual(rep["result"]["verdict"],"待补")
        bad=self.h("tok-admin","security",SEC40_ACTIONS[0],{"key":"none","evidence_hash":"e"*16})
        self.assertFalse(bad["ok"],bad)
        ub=self.h("tok-user","security","sec40_checkpoint")
        self.assertFalse(ub["ok"])
    def test_pricing51_pack_pending(self):
        pack=self.h("tok-user","pricing","p51_oversight_review_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
        st=self.h("tok-user","pricing","p51_completion_review_status",{"month":"2026-12"})
        self.assertTrue(st["ok"],st)
        bad=self.h("tok-admin","pricing","p51_review_completion_oversight",{"month":"2026-12","task":"none","evidence_hash":"e"*16})
        self.assertFalse(bad["ok"],bad)
        ub=self.h("tok-user","pricing","p51_review_sla_oversight",{"evidence_hash":"e"*16})
        self.assertFalse(ub["ok"])
    def test_enforce_gate(self):
        on=self.h("tok-admin","security","set_enforce",{"on":True},confirm="tok-plat")
        self.assertTrue(on["ok"],on)
        denied=self.h("tok-user","pricing","p51_daily_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertFalse(denied["ok"],denied)
        inv=self.h("tok-user","security","closeout49_inventory")
        self.assertTrue(inv["ok"],inv); self.assertTrue(inv["result"]["security_enforce"])
        rep=self.h("tok-user","security",SEC40_ACTIONS[4])
        self.assertTrue(rep["ok"],rep)
    def test_checkpoint_audit_secret_idem(self):
        for organ,action in (("pricing","p51_checkpoint"),("security","sec40_checkpoint")):
            cp=self.h("tok-admin",organ,action); self.assertTrue(cp["ok"],cp); self.assertTrue(cp["result"]["checkpoint"])
        bad=self.h("tok-admin","pricing","p51_review_sla_oversight",{"evidence_hash":"e"*16,"api_key":"dummy-not-a-real-key"})
        self.assertFalse(bad["ok"],bad)
        f=self.h("tok-user","security","closeout49_inventory",{},idem="inv-1")
        a=self.h("tok-user","security","closeout49_inventory",{},idem="inv-1")
        self.assertTrue(f["ok"] and a["ok"]); self.assertEqual(f["result"]["verdict"],a["result"]["verdict"])
    def test_prior_layers_reachable(self):
        inv=self.h("tok-user","security","closeout48_inventory")
        self.assertTrue(inv["ok"],inv); self.assertFalse(inv["result"]["security40_wired"])
        pack=self.h("tok-user","pricing","p50_review_oversight_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
        eco=self.h("tok-user","eco_service","eco33_closure_pack")
        self.assertTrue(eco["ok"],eco)
if __name__=="__main__": unittest.main()
