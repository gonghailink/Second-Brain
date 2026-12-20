import unittest
from wire_close50 import WireClose50
class WireClose50Test(unittest.TestCase):
    def setUp(self):
        self.w=WireClose50()
        for tok,actor,role in (("tok-user","alice","user"),("tok-admin","boss","admin"),("tok-plat","platform","platform")):
            self.w.register_token(tok,actor,role)
    def h(self,tok,organ,action,payload=None,idem=None,confirm=None):
        env={"token":tok,"organ":organ,"action":action,"payload":payload or {},"idempotency_key":idem}
        if confirm: env["confirm_token"]=confirm
        return self.w.handle(env)
    def test_health_inventory_shared(self):
        h=self.w.health()
        for k in ("eco34_wired","pricing52_wired","security40_wired","pricing51_wired","eco33_wired"): self.assertTrue(h[k],k)
        self.assertFalse(h["security41_wired"])
        self.assertEqual(h["gen_close50_layers"],["eco-service34","pricing52"])
        inv=self.h("tok-user","security","closeout50_inventory")
        self.assertTrue(inv["ok"],inv); self.assertEqual(inv["result"]["verdict"],"待补")
        self.assertTrue(inv["result"]["eco34_wired"]); self.assertFalse(inv["result"]["security41_wired"])
        self.assertIs(self.w.eco34.base,self.w.eco33)
        self.assertIs(self.w.survival_review_oversight52.p,self.w.survival_oversight_review51)
    def test_eco34_pack_and_gate(self):
        pack=self.h("tok-user","eco_service","eco34_closure_pack")
        self.assertTrue(pack["ok"],pack)
        un=self.h("tok-user","eco_service","eco34_unreviewed_scan_supervisions")
        self.assertTrue(un["ok"],un)
        bad=self.h("tok-admin","eco_service","eco34_review_scan_supervision",{"index":0,"evidence_hash":"e"*16})
        self.assertFalse(bad["ok"],bad)
        ub=self.h("tok-user","eco_service","eco34_checkpoint")
        self.assertFalse(ub["ok"])
    def test_pricing52_pack_pending(self):
        pack=self.h("tok-user","pricing","p52_review_oversight_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
        st=self.h("tok-user","pricing","p52_completion_oversight_status",{"month":"2026-12"})
        self.assertTrue(st["ok"],st)
        bad=self.h("tok-admin","pricing","p52_oversee_completion_review",{"month":"2026-12","task":"none","evidence_hash":"e"*16})
        self.assertFalse(bad["ok"],bad)
        ub=self.h("tok-user","pricing","p52_oversee_sla_review",{"evidence_hash":"e"*16})
        self.assertFalse(ub["ok"])
    def test_enforce_gate(self):
        on=self.h("tok-admin","security","set_enforce",{"on":True},confirm="tok-plat")
        self.assertTrue(on["ok"],on)
        denied=self.h("tok-user","pricing","p52_daily_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertFalse(denied["ok"],denied)
        denied2=self.h("tok-user","eco_service","eco34_closure_pack")
        self.assertFalse(denied2["ok"],denied2)
        inv=self.h("tok-user","security","closeout50_inventory")
        self.assertTrue(inv["ok"],inv); self.assertTrue(inv["result"]["security_enforce"])
    def test_checkpoint_audit_secret_idem(self):
        for organ,action in (("pricing","p52_checkpoint"),("eco_service","eco34_checkpoint")):
            cp=self.h("tok-admin",organ,action); self.assertTrue(cp["ok"],cp); self.assertTrue(cp["result"]["checkpoint"])
        bad=self.h("tok-admin","pricing","p52_oversee_sla_review",{"evidence_hash":"e"*16,"api_key":"dummy-not-a-real-key"})
        self.assertFalse(bad["ok"],bad)
        f=self.h("tok-user","security","closeout50_inventory",{},idem="inv-1")
        a=self.h("tok-user","security","closeout50_inventory",{},idem="inv-1")
        self.assertTrue(f["ok"] and a["ok"]); self.assertEqual(f["result"]["verdict"],a["result"]["verdict"])
    def test_prior_layers_reachable(self):
        inv=self.h("tok-user","security","closeout49_inventory")
        self.assertTrue(inv["ok"],inv); self.assertFalse(inv["result"]["eco34_wired"])
        pack=self.h("tok-user","pricing","p51_oversight_review_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
        eco=self.h("tok-user","eco_service","eco33_closure_pack")
        self.assertTrue(eco["ok"],eco)
if __name__=="__main__": unittest.main()
