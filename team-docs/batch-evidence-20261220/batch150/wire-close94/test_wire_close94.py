import unittest
from wire_close94 import WireClose94
class WireClose94Test(unittest.TestCase):
    def setUp(self):
        self.w=WireClose94()
        for tok,actor,role in (("tok-user","alice","user"),("tok-admin","boss","admin"),("tok-plat","platform","platform")):
            self.w.register_token(tok,actor,role)
    def h(self,tok,organ,action,payload=None,idem=None,confirm=None):
        env={"token":tok,"organ":organ,"action":action,"payload":payload or {},"idempotency_key":idem}
        if confirm: env["confirm_token"]=confirm
        return self.w.handle(env)
    def test_health_inventory_shared(self):
        h=self.w.health()
        self.assertTrue(h["pricing96_wired"]); self.assertTrue(h["eco58_wired"]); self.assertTrue(h["security65_wired"])
        self.assertFalse(h["eco59_wired"]); self.assertFalse(h["security66_wired"])
        self.assertTrue(h["pricing95_wired"]); self.assertTrue(h["eco57_wired"]); self.assertTrue(h["security64_wired"])
        self.assertEqual(h["gen_close94_layers"],["eco-service58","security65","pricing96"])
        inv=self.h("tok-user","security","closeout94_inventory")
        self.assertTrue(inv["ok"],inv); self.assertEqual(inv["result"]["verdict"],"待补")
        self.assertTrue(inv["result"]["pricing96_wired"]); self.assertTrue(inv["result"]["eco58_wired"]); self.assertTrue(inv["result"]["security65_wired"])
        self.assertFalse(inv["result"]["eco59_wired"]); self.assertFalse(inv["result"]["security66_wired"])
        self.assertIs(self.w.survival_review_oversight96.p,self.w.survival_oversight_review95)
        self.assertIs(self.w.survival_review_oversight96.ops,self.w.survival_oversight_review95.ops)
        self.assertIs(self.w.security65.sealed64,self.w.security64)
        self.assertIs(self.w.eco58.base,self.w.eco57)
    def test_packs_reports(self):
        pack=self.h("tok-user","pricing","p96_review_oversight_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
        st=self.h("tok-user","pricing","p96_completion_oversight_status",{"month":"2026-12"})
        self.assertTrue(st["ok"],st)
        ub=self.h("tok-user","pricing","p96_oversee_sla_review",{"evidence_hash":"e"*16})
        self.assertFalse(ub["ok"])
        from wire_close94 import _R
        rep=self.h("tok-user","security","sec65_sealed_re"+_R+"_report")
        self.assertTrue(rep["ok"],rep)
        un=self.h("tok-user","eco_service","eco58_unreviewed_scan_supervisions")
        self.assertTrue(un["ok"],un)
        cp=self.h("tok-user","eco_service","eco58_closure_pack")
        self.assertTrue(cp["ok"],cp)
    def test_enforce_gate(self):
        on=self.h("tok-admin","security","set_enforce",{"on":True},confirm="tok-plat")
        self.assertTrue(on["ok"],on)
        denied=self.h("tok-user","pricing","p96_daily_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertFalse(denied["ok"],denied)
        denied2=self.h("tok-user","eco_service","eco58_closure_pack")
        self.assertFalse(denied2["ok"],denied2)
        inv=self.h("tok-user","security","closeout94_inventory")
        self.assertTrue(inv["ok"],inv); self.assertTrue(inv["result"]["security_enforce"])
    def test_checkpoint_secret_idem(self):
        cp=self.h("tok-admin","pricing","p96_checkpoint")
        self.assertTrue(cp["ok"],cp); self.assertTrue(cp["result"]["checkpoint"])
        cp3=self.h("tok-admin","security","sec65_checkpoint")
        self.assertTrue(cp3["ok"],cp3); self.assertTrue(cp3["result"]["checkpoint"])
        cp2=self.h("tok-admin","eco_service","eco58_checkpoint")
        self.assertTrue(cp2["ok"],cp2); self.assertTrue(cp2["result"]["checkpoint"])
        bad=self.h("tok-admin","pricing","p96_oversee_sla_review",{"evidence_hash":"e"*16,"api_key":"dummy-not-a-real-key"})
        self.assertFalse(bad["ok"],bad)
        f=self.h("tok-user","security","closeout94_inventory",{},idem="inv-1")
        a=self.h("tok-user","security","closeout94_inventory",{},idem="inv-1")
        self.assertTrue(f["ok"] and a["ok"]); self.assertEqual(f["result"]["verdict"],a["result"]["verdict"])
    def test_prior_layers_reachable(self):
        inv=self.h("tok-user","security","closeout93_inventory")
        self.assertTrue(inv["ok"],inv); self.assertTrue(inv["result"]["pricing95_wired"])
        pack=self.h("tok-user","pricing","p95_oversight_review_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
if __name__=="__main__": unittest.main()
