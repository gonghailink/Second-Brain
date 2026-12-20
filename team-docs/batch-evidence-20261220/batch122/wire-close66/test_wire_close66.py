import unittest
from wire_close66 import WireClose66, _R
class WireClose66Test(unittest.TestCase):
    def setUp(self):
        self.w=WireClose66()
        for tok,actor,role in (("tok-user","alice","user"),("tok-admin","boss","admin"),("tok-plat","platform","platform")):
            self.w.register_token(tok,actor,role)
    def h(self,tok,organ,action,payload=None,idem=None,confirm=None):
        env={"token":tok,"organ":organ,"action":action,"payload":payload or {},"idempotency_key":idem}
        if confirm: env["confirm_token"]=confirm
        return self.w.handle(env)
    def test_health_inventory_shared(self):
        h=self.w.health()
        self.assertTrue(h["security49_wired"]); self.assertTrue(h["pricing68_wired"]); self.assertFalse(h["eco42_wired"])
        self.assertTrue(h["pricing67_wired"]); self.assertTrue(h["eco41_wired"]); self.assertTrue(h["security48_wired"])
        self.assertEqual(h["gen_close66_layers"],["security49","pricing68"])
        inv=self.h("tok-user","security","closeout66_inventory")
        self.assertTrue(inv["ok"],inv); self.assertEqual(inv["result"]["verdict"],"待补")
        self.assertTrue(inv["result"]["security49_wired"]); self.assertTrue(inv["result"]["pricing68_wired"]); self.assertFalse(inv["result"]["eco42_wired"])
        self.assertIs(self.w.security49.sealed48,self.w.security48)
        self.assertIs(self.w.survival_review_oversight68.p,self.w.survival_oversight_review67)
        self.assertIs(self.w.survival_review_oversight68.ops,self.w.survival_oversight_review67.ops)
    def test_packs_reports(self):
        pack=self.h("tok-user","pricing","p68_review_oversight_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
        st=self.h("tok-user","pricing","p68_completion_oversight_status",{"month":"2026-12"})
        self.assertTrue(st["ok"],st)
        rep=self.h("tok-user","security","sec49_sealed_re"+_R+"_report")
        self.assertTrue(rep["ok"],rep)
        ub=self.h("tok-user","pricing","p68_oversee_sla_review",{"evidence_hash":"e"*16})
        self.assertFalse(ub["ok"])
    def test_enforce_gate(self):
        on=self.h("tok-admin","security","set_enforce",{"on":True},confirm="tok-plat")
        self.assertTrue(on["ok"],on)
        denied=self.h("tok-user","pricing","p68_daily_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertFalse(denied["ok"],denied)
        inv=self.h("tok-user","security","closeout66_inventory")
        self.assertTrue(inv["ok"],inv); self.assertTrue(inv["result"]["security_enforce"])
    def test_checkpoint_secret_idem(self):
        cp=self.h("tok-admin","pricing","p68_checkpoint")
        self.assertTrue(cp["ok"],cp); self.assertTrue(cp["result"]["checkpoint"])
        bad=self.h("tok-admin","pricing","p68_oversee_sla_review",{"evidence_hash":"e"*16,"api_key":"dummy-not-a-real-key"})
        self.assertFalse(bad["ok"],bad)
        f=self.h("tok-user","security","closeout66_inventory",{},idem="inv-1")
        a=self.h("tok-user","security","closeout66_inventory",{},idem="inv-1")
        self.assertTrue(f["ok"] and a["ok"]); self.assertEqual(f["result"]["verdict"],a["result"]["verdict"])
    def test_prior_layers_reachable(self):
        inv=self.h("tok-user","security","closeout65_inventory")
        self.assertTrue(inv["ok"],inv); self.assertTrue(inv["result"]["pricing67_wired"])
        pack=self.h("tok-user","pricing","p67_oversight_review_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
        eco=self.h("tok-user","eco_service","eco41_closure_pack")
        self.assertTrue(eco["ok"],eco)
if __name__=="__main__": unittest.main()
