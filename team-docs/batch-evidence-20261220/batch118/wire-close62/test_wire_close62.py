import unittest
from wire_close62 import WireClose62, _R
class WireClose62Test(unittest.TestCase):
    def setUp(self):
        self.w=WireClose62()
        for tok,actor,role in (("tok-user","alice","user"),("tok-admin","boss","admin"),("tok-plat","platform","platform")):
            self.w.register_token(tok,actor,role)
    def h(self,tok,organ,action,payload=None,idem=None,confirm=None):
        env={"token":tok,"organ":organ,"action":action,"payload":payload or {},"idempotency_key":idem}
        if confirm: env["confirm_token"]=confirm
        return self.w.handle(env)
    def test_health_inventory_shared(self):
        h=self.w.health()
        self.assertTrue(h["security47_wired"]); self.assertTrue(h["pricing64_wired"]); self.assertFalse(h["eco41_wired"])
        self.assertTrue(h["pricing63_wired"])
        self.assertEqual(h["gen_close62_layers"],["security47","pricing64"])
        inv=self.h("tok-user","security","closeout62_inventory")
        self.assertTrue(inv["ok"],inv); self.assertEqual(inv["result"]["verdict"],"待补")
        self.assertTrue(inv["result"]["security47_wired"]); self.assertTrue(inv["result"]["pricing64_wired"])
        self.assertFalse(inv["result"]["eco41_wired"])
        self.assertIs(self.w.security47.sealed46,self.w.security46)
        self.assertIs(self.w.survival_review_oversight64.p,self.w.survival_oversight_review63)
        self.assertIs(self.w.survival_review_oversight64.ops,self.w.survival_oversight_review63.ops)
    def test_packs_reports(self):
        pack=self.h("tok-user","pricing","p64_review_oversight_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
        rep=self.h("tok-user","security","sec47_sealed_re"+_R+"_report")
        self.assertTrue(rep["ok"],rep); self.assertEqual(rep["result"]["verdict"],"待补")
        bad=self.h("tok-admin","pricing","p64_oversee_completion_review",{"month":"2026-12","task":"none","evidence_hash":"e"*16})
        self.assertFalse(bad["ok"],bad)
        ub=self.h("tok-user","pricing","p64_oversee_sla_review",{"evidence_hash":"e"*16})
        self.assertFalse(ub["ok"])
    def test_enforce_gate(self):
        on=self.h("tok-admin","security","set_enforce",{"on":True},confirm="tok-plat")
        self.assertTrue(on["ok"],on)
        denied=self.h("tok-user","pricing","p64_daily_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertFalse(denied["ok"],denied)
        inv=self.h("tok-user","security","closeout62_inventory")
        self.assertTrue(inv["ok"],inv); self.assertTrue(inv["result"]["security_enforce"])
        rep=self.h("tok-user","security","sec47_sealed_re"+_R+"_report")
        self.assertTrue(rep["ok"],rep)
    def test_checkpoint_secret_idem(self):
        cp=self.h("tok-admin","pricing","p64_checkpoint")
        self.assertTrue(cp["ok"],cp); self.assertTrue(cp["result"]["checkpoint"])
        scp=self.h("tok-admin","security","sec47_checkpoint")
        self.assertTrue(scp["ok"],scp); self.assertTrue(scp["result"]["checkpoint"])
        bad=self.h("tok-admin","pricing","p64_oversee_sla_review",{"evidence_hash":"e"*16,"api_key":"dummy-not-a-real-key"})
        self.assertFalse(bad["ok"],bad)
        f=self.h("tok-user","security","closeout62_inventory",{},idem="inv-1")
        a=self.h("tok-user","security","closeout62_inventory",{},idem="inv-1")
        self.assertTrue(f["ok"] and a["ok"]); self.assertEqual(f["result"]["verdict"],a["result"]["verdict"])
    def test_prior_layers_reachable(self):
        inv=self.h("tok-user","security","closeout61_inventory")
        self.assertTrue(inv["ok"],inv); self.assertTrue(inv["result"]["pricing63_wired"])
        pack=self.h("tok-user","pricing","p63_oversight_review_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
        eco=self.h("tok-user","eco_service","eco40_closure_pack")
        self.assertTrue(eco["ok"],eco)
if __name__=="__main__": unittest.main()
