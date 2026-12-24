import copy, unittest
import websocket_check as w
def run(**kw):
    r={"run_id":"semantic-websocket-1","case_ref":"ws-case-1","measured_at":"2026-12-25T02:00:00+08:00","cohort_hash":"a"*64,"status":"completed","reason":None,"declared_channels":40,"healthy_channels":38,"text_channels":25,"binary_channels":15,"dropped_events":20,"recovered_events":19,"declared_unhealthy_rate":0.05,"declared_unrecovered_rate":0.05,"unhealthy_target":0.1,"unrecovered_target":0.1,"unauthorized_channels":0,"meets_target":True}
    r.update(kw); return r
def data(runs=None,**kw):
    d={"item":"semantic_contrast100","price":None,"flips_true_number":False,"true_number":"0/68","runs":runs if runs is not None else [run()]}
    d.update(kw); return d
class T(unittest.TestCase):
    def test_valid(self): self.assertEqual(w.validate(data())["verdict"],"valid")
    def test_empty(self): self.assertEqual(w.validate(data([]))["verdict"],"no_websocket_record")
    def test_flips_always_false(self):
        r=w.validate(data()); self.assertFalse(r["flips_true_number"]); self.assertEqual(r["true_number"],"0/68"); self.assertIsNone(r["price"])
    def test_sum_mismatch(self): self.assertEqual(w.validate(data([run(text_channels=24)]))["verdict"],"invalid")
    def test_rate_mismatch(self): self.assertEqual(w.validate(data([run(declared_unhealthy_rate=0.5)]))["verdict"],"invalid")
    def test_unauthorized_blocks_meets(self): self.assertEqual(w.validate(data([run(unauthorized_channels=1)]))["verdict"],"invalid")
    def test_hiding_rejected(self): self.assertEqual(w.validate(data([run(meets_target=False)]))["verdict"],"invalid")
    def test_small_sample_claim(self): self.assertEqual(w.validate(data([run(declared_channels=10,healthy_channels=10,text_channels=5,binary_channels=5,declared_unhealthy_rate=0.0)]))["verdict"],"invalid")
    def test_forbidden_url(self):
        d=data(); d["runs"][0]["ws_url"]="x"; self.assertEqual(w.validate(d)["verdict"],"invalid")
    def test_failed_attention(self):
        r=run(status="failed",reason="socket closed")
        for f in ("declared_channels","healthy_channels","text_channels","binary_channels","dropped_events","recovered_events","declared_unhealthy_rate","declared_unrecovered_rate","unhealthy_target","unrecovered_target","unauthorized_channels","meets_target"): r[f]=None
        self.assertEqual(w.validate(data([r]))["verdict"],"websocket_attention")
    def test_synthetic(self): self.assertEqual(w.validate(data(synthetic=True))["verdict"],"invalid")
    def test_hash(self):
        d=data(); d["websocket_hash"]=w.websocket_hash(d["runs"]); self.assertEqual(w.validate(d)["verdict"],"valid")
        d["websocket_hash"]="b"*64; self.assertEqual(w.validate(d)["verdict"],"invalid")
    def test_bool_int(self): self.assertEqual(w.validate(data([run(declared_channels=True)]))["verdict"],"invalid")
    def test_no_network_imports(self):
        src=open(w.__file__).read()
        for m in ("urllib","requests","socket","subprocess"): self.assertNotIn(f"import {m}",src)
if __name__=="__main__": unittest.main()
