import copy, unittest
import mqtt_check as w
def run(**kw):
    r={"run_id":"semantic-mqtt-1","case_ref":"mqtt-case-1","measured_at":"2026-12-25T02:00:00+08:00","cohort_hash":"a"*64,"status":"completed","reason":None,"declared_topics":40,"acked_topics":38,"qos1_topics":25,"qos2_topics":15,"disconnected_sessions":20,"resumed_sessions":19,"declared_unacked_rate":0.05,"declared_unresumed_rate":0.05,"unacked_target":0.1,"unresumed_target":0.1,"duplicate_deliveries_accepted":0,"meets_target":True}
    r.update(kw); return r
def data(runs=None,**kw):
    d={"item":"semantic_contrast100","price":None,"flips_true_number":False,"true_number":"0/68","runs":runs if runs is not None else [run()]}
    d.update(kw); return d
class T(unittest.TestCase):
    def test_valid(self): self.assertEqual(w.validate(data())["verdict"],"valid")
    def test_empty(self): self.assertEqual(w.validate(data([]))["verdict"],"no_mqtt_record")
    def test_flips_always_false(self):
        r=w.validate(data()); self.assertFalse(r["flips_true_number"]); self.assertEqual(r["true_number"],"0/68"); self.assertIsNone(r["price"])
    def test_sum_mismatch(self): self.assertEqual(w.validate(data([run(qos1_topics=24)]))["verdict"],"invalid")
    def test_rate_mismatch(self): self.assertEqual(w.validate(data([run(declared_unacked_rate=0.5)]))["verdict"],"invalid")
    def test_duplicate_blocks_meets(self): self.assertEqual(w.validate(data([run(duplicate_deliveries_accepted=1)]))["verdict"],"invalid")
    def test_hiding_rejected(self): self.assertEqual(w.validate(data([run(meets_target=False)]))["verdict"],"invalid")
    def test_small_sample_claim(self): self.assertEqual(w.validate(data([run(declared_topics=10,acked_topics=10,qos1_topics=5,qos2_topics=5,declared_unacked_rate=0.0)]))["verdict"],"invalid")
    def test_forbidden_url(self):
        d=data(); d["runs"][0]["broker_url"]="x"; self.assertEqual(w.validate(d)["verdict"],"invalid")
    def test_failed_attention(self):
        r=run(status="failed",reason="broker unreachable")
        for f in ("declared_topics","acked_topics","qos1_topics","qos2_topics","disconnected_sessions","resumed_sessions","declared_unacked_rate","declared_unresumed_rate","unacked_target","unresumed_target","duplicate_deliveries_accepted","meets_target"): r[f]=None
        self.assertEqual(w.validate(data([r]))["verdict"],"mqtt_attention")
    def test_synthetic(self): self.assertEqual(w.validate(data(synthetic=True))["verdict"],"invalid")
    def test_hash(self):
        d=data(); d["mqtt_hash"]=w.mqtt_hash(d["runs"]); self.assertEqual(w.validate(d)["verdict"],"valid")
        d["mqtt_hash"]="b"*64; self.assertEqual(w.validate(d)["verdict"],"invalid")
    def test_bool_int(self): self.assertEqual(w.validate(data([run(declared_topics=True)]))["verdict"],"invalid")
    def test_no_network_imports(self):
        src=open(w.__file__).read()
        for m in ("urllib","requests","socket","subprocess"): self.assertNotIn(f"import {m}",src)
    def test_duplicate_honest_false_valid(self): self.assertEqual(w.validate(data([run(duplicate_deliveries_accepted=2,meets_target=False)]))["verdict"],"valid")
    def test_forbidden_topic_client(self):
        for f in ("topic_name","client_id","mqtt_password"):
            d=data(); d["runs"][0][f]="x"; self.assertEqual(w.validate(d)["verdict"],"invalid",f)
    def test_qos_single_type_rejected(self): self.assertEqual(w.validate(data([run(qos1_topics=40,qos2_topics=0)]))["verdict"],"invalid")
    def test_unresumed_rate_mismatch(self): self.assertEqual(w.validate(data([run(declared_unresumed_rate=0.5)]))["verdict"],"invalid")
if __name__=="__main__": unittest.main()
