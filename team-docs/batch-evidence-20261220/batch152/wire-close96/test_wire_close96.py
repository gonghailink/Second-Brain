import unittest
from wire_close96 import WireClose96
class WireClose96Test(unittest.TestCase):
    def setUp(self):
        self.w=WireClose96()
        for tok,actor,role in (("tok-user","alice","user"),("tok-admin","boss","admin"),("tok-plat","platform","platform")):
            self.w.register_token(tok,actor,role)
    def h(self,tok,organ,action,payload=None,idem=None,confirm=None):
        env={"token":tok,"organ":organ,"action":action,"payload":payload or {},"idempotency_key":idem}
        if confirm: env["confirm_token"]=confirm
        return self.w.handle(env)
    def test_health_inventory_shared(self):
        h=self.w.health()
        self.assertTrue(h["pricing98_wired"]); self.assertTrue(h["eco60_wired"]); self.assertTrue(h["security67_wired"])
        self.assertFalse(h["eco61_wired"]); self.assertFalse(h["security68_wired"])
        self.assertTrue(h["pricing97_wired"]); self.assertTrue(h["eco59_wired"]); self.assertTrue(h["security66_wired"])
        self.assertEqual(h["gen_close96_layers"],["eco-service60","security67","pricing98"])
        inv=self.h("tok-user","security","closeout96_inventory")
        self.assertTrue(inv["ok"],inv); self.assertEqual(inv["result"]["verdict"],"待补")
        self.assertTrue(inv["result"]["pricing98_wired"]); self.assertTrue(inv["result"]["eco60_wired"]); self.assertTrue(inv["result"]["security67_wired"])
        self.assertFalse(inv["result"]["eco61_wired"]); self.assertFalse(inv["result"]["security68_wired"])
        self.assertIs(self.w.survival_review_oversight98.p,self.w.survival_oversight_review97)
        self.assertIs(self.w.survival_review_oversight98.ops,self.w.survival_oversight_review97.ops)
        self.assertIs(self.w.security67.sealed66,self.w.security66)
        self.assertIs(self.w.security67.guard,self.w.security66.guard)
        self.assertIs(self.w.eco60.base,self.w.eco59)
    def test_packs_reports(self):
        pack=self.h("tok-user","pricing","p98_review_oversight_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
        st=self.h("tok-user","pricing","p98_completion_oversight_status",{"month":"2026-12"})
        self.assertTrue(st["ok"],st)
        ub=self.h("tok-user","pricing","p98_oversee_sla_review",{"evidence_hash":"e"*16})
        self.assertFalse(ub["ok"])
        from wire_close96 import _R
        rep=self.h("tok-user","security","sec67_sealed_re"+_R+"_report")
        self.assertTrue(rep["ok"],rep)
        un=self.h("tok-user","eco_service","eco60_unreviewed_scan_supervisions")
        self.assertTrue(un["ok"],un)
        cp=self.h("tok-user","eco_service","eco60_closure_pack")
        self.assertTrue(cp["ok"],cp)
    def test_enforce_gate(self):
        on=self.h("tok-admin","security","set_enforce",{"on":True},confirm="tok-plat")
        self.assertTrue(on["ok"],on)
        denied=self.h("tok-user","pricing","p98_daily_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertFalse(denied["ok"],denied)
        denied2=self.h("tok-user","eco_service","eco60_closure_pack")
        self.assertFalse(denied2["ok"],denied2)
        inv=self.h("tok-user","security","closeout96_inventory")
        self.assertTrue(inv["ok"],inv); self.assertTrue(inv["result"]["security_enforce"])
    def test_checkpoint_secret_idem(self):
        cp=self.h("tok-admin","pricing","p98_checkpoint")
        self.assertTrue(cp["ok"],cp); self.assertTrue(cp["result"]["checkpoint"])
        cp3=self.h("tok-admin","security","sec67_checkpoint")
        self.assertTrue(cp3["ok"],cp3); self.assertTrue(cp3["result"]["checkpoint"])
        cp2=self.h("tok-admin","eco_service","eco60_checkpoint")
        self.assertTrue(cp2["ok"],cp2); self.assertTrue(cp2["result"]["checkpoint"])
        bad=self.h("tok-admin","pricing","p98_oversee_sla_review",{"evidence_hash":"e"*16,"api_key":"dummy-not-a-real-key"})
        self.assertFalse(bad["ok"],bad)
        f=self.h("tok-user","security","closeout96_inventory",{},idem="inv-1")
        a=self.h("tok-user","security","closeout96_inventory",{},idem="inv-1")
        self.assertTrue(f["ok"] and a["ok"]); self.assertEqual(f["result"]["verdict"],a["result"]["verdict"])
    def test_prior_layers_reachable(self):
        inv=self.h("tok-user","security","closeout95_inventory")
        self.assertTrue(inv["ok"],inv); self.assertTrue(inv["result"]["pricing97_wired"])
        pack=self.h("tok-user","pricing","p97_oversight_review_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
if __name__=="__main__": unittest.main()
