import copy, hashlib, unittest
from junshi_signoffs_check import check_registry, registry_digest, GATES

def make():
    items=[]
    for i,g in enumerate(sorted(GATES),1):
        items.append({"signoff_id":f"junshi-signoff-{i}","gate":g,
            "title":f"{g} gate signoff record","signer_seat":"deeprhys-chair",
            "prepared_by":"liudi-seat","signed_at":"2026-12-20T10:00:00+08:00",
            "expires_at":"2027-01-20T10:00:00+08:00","verdict":"signed",
            "note":"evidence reviewed in full",
            "evidence_hash":hashlib.sha256(g.encode()).hexdigest(),
            "contains_answer_key":False,"contains_sealed_content":False})
    reg={"set_id":"junshi-blind-v2","registry_id":"junshi-blind-v2-signoffs-1",
        "declared_at":"2026-12-24T10:00:00+08:00","declared_by":"deeprhys-chair",
        "signoffs":items,"declared_counts":{"total":8,"signed":8,"rejected":0,
        "revoked":0,"uncovered":0,"expired":0},"registry_hash":"",
        "true_number":"0/31","price":None,"synthetic":False,
        "flips_true_number":False,"lights_lit":0}
    reg["registry_hash"]=registry_digest(reg)
    return reg

def fix(reg):
    # recompute counts roughly for mutation tests where needed by caller
    reg["registry_hash"]=registry_digest(reg)
    return reg

class T(unittest.TestCase):
    def test_ok(self):
        r=check_registry(make()); self.assertEqual(r["status"],"ok"); self.assertFalse(r["flips_true_number"])
    def test_empty(self):
        reg=make(); reg["signoffs"]=[]; fix(reg)
        self.assertIn("no_signoffs_record",check_registry(reg)["errors"])
    def test_self_sign(self):
        reg=make(); reg["signoffs"][0]["prepared_by"]="deeprhys-chair"; fix(reg)
        self.assertTrue(any("self-sign" in e for e in check_registry(reg)["errors"]))
    def test_pipeline_signer(self):
        reg=make(); reg["signoffs"][0]["signer_seat"]="junshi-pipeline"; fix(reg)
        self.assertTrue(any("signer_seat" in e for e in check_registry(reg)["errors"]))
    def test_missing_gate_pending(self):
        reg=make(); reg["signoffs"]=reg["signoffs"][:-1]
        reg["declared_counts"].update(total=7,signed=7,uncovered=1); fix(reg)
        r=check_registry(reg); self.assertEqual(r["status"],"pending"); self.assertEqual(len(r["uncovered_gates"]),1)
    def test_expired_pending(self):
        reg=make(); reg["signoffs"][0]["expires_at"]="2026-12-23T10:00:00+08:00"
        reg["declared_counts"].update(uncovered=1,expired=1); fix(reg)
        r=check_registry(reg); self.assertEqual(r["status"],"pending"); self.assertEqual(r["expired_signoffs"],["junshi-signoff-1"])
    def test_rejected_no_evidence(self):
        reg=make(); s=reg["signoffs"][0]; s["verdict"]="rejected"
        reg["declared_counts"].update(signed=7,rejected=1,uncovered=1); fix(reg)
        self.assertTrue(any("must not carry" in e for e in check_registry(reg)["errors"]))
    def test_signed_needs_hash(self):
        reg=make(); reg["signoffs"][0]["evidence_hash"]=None; fix(reg)
        self.assertTrue(any("evidence_hash" in e for e in check_registry(reg)["errors"]))
    def test_dup_hash(self):
        reg=make(); reg["signoffs"][1]["evidence_hash"]=reg["signoffs"][0]["evidence_hash"]; fix(reg)
        self.assertTrue(any("duplicate evidence" in e for e in check_registry(reg)["errors"]))
    def test_expiry_too_long(self):
        reg=make(); reg["signoffs"][0]["expires_at"]="2027-06-01T10:00:00+08:00"; fix(reg)
        self.assertTrue(any("90 days" in e for e in check_registry(reg)["errors"]))
    def test_answer_key(self):
        reg=make(); reg["signoffs"][0]["contains_answer_key"]=True; fix(reg)
        self.assertTrue(any("answer_key" in e for e in check_registry(reg)["errors"]))
    def test_synthetic(self):
        reg=make(); reg["synthetic"]=True; fix(reg)
        self.assertTrue(any("synthetic" in e for e in check_registry(reg)["errors"]))
    def test_price(self):
        reg=make(); reg["price"]=15; fix(reg)
        self.assertTrue(any("price" in e for e in check_registry(reg)["errors"]))
    def test_lights(self):
        reg=make(); reg["lights_lit"]=1; fix(reg)
        self.assertTrue(any("lights_lit" in e for e in check_registry(reg)["errors"]))
    def test_credential(self):
        reg=make(); reg["signoffs"][0]["api_key"]="x"; fix(reg)
        r=check_registry(reg); self.assertTrue(any("credential" in e for e in r["errors"]))
    def test_hash_mismatch(self):
        reg=make(); reg["registry_hash"]="0"*64
        self.assertTrue(any("registry_hash" in e for e in check_registry(reg)["errors"]))
    def test_counts_bool(self):
        reg=make(); reg["declared_counts"]["signed"]=True; fix(reg)
        self.assertTrue(any("declared signed" in e for e in check_registry(reg)["errors"]))
    def test_id_order(self):
        reg=make(); reg["signoffs"][1]["signoff_id"]="junshi-signoff-1"; fix(reg)
        self.assertTrue(any("duplicate" in e or "increase" in e for e in check_registry(reg)["errors"]))

if __name__=="__main__":
    unittest.main()
