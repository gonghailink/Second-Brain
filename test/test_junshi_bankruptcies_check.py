#!/usr/bin/env python3
import hashlib, pathlib, unittest
from junshi_bankruptcies_check import check_registry, main, registry_digest
LAYERS = ["personal", "company", "listed", "country"]
def rec(i, layer, **kw):
    e = {"bankruptcies_id": f"junshi-bankruptcies-{i}", "layer": layer,
         "subject_ref": f"bankruptcies-subject-{layer}-real",
         "bankruptcies_hash": hashlib.sha256(f"r-{i}".encode()).hexdigest(),
         "total_bankruptcies": 20, "discharged_bankruptcies": 19,
         "declared_discharged_pct": 95.0, "min_discharged_pct": 90, "min_bankruptcies": 10,
         "undischarged_bankruptcies": 1, "declared_undischarged_pct": 5.0, "max_undischarged_pct": 10,
         "critical_bankruptcies": 5, "critical_discharged": 5, "source_discharge_pct": 100.0,
         "measured_at": "2026-12-25T00:00:00+08:00", "status": "active",
         "recorded_by": "liudi-seat", "discharged_by": "deeprhys-chair",
         "recorded_at": f"2026-12-25T00:0{i}:00+08:00",
         "retired_reason": None, "contains_answer_key": False,
         "contains_sealed_content": False}
    e.update(kw); return e
def reg(records=None, **kw):
    if records is None: records = [rec(i+1, l) for i, l in enumerate(LAYERS)]
    counts = {"total": len(records),
              "active": sum(1 for r in records if r.get("status")=="active"),
              "retired": sum(1 for r in records if r.get("status")=="retired"),
              "proposed": sum(1 for r in records if r.get("status")=="proposed"),
              "uncovered": 0, "under_rate": 0, "unresolved": 0, "indischarged": 0}
    r = {"set_id": "junshi-blind-v2", "registry_id": "junshi-blind-v2-bankruptcies-1",
         "declared_at": "2026-12-25T01:00:00+08:00", "declared_by": "deeprhys-chair",
         "records": records, "declared_counts": counts, "registry_hash": "",
         "true_number": "0/31", "price": None, "synthetic": False,
         "flips_true_number": False, "lights_lit": 0}
    r.update(kw); r["registry_hash"] = registry_digest(r); return r
def fix(r): r["registry_hash"] = registry_digest(r); return r
def base(): return [rec(i+1, l) for i, l in enumerate(LAYERS)]
class BankruptciesTest(unittest.TestCase):
    def test_valid(self):
        o = check_registry(reg()); self.assertEqual(o["status"], "valid", o)
        self.assertEqual(o["true_number"], "0/31"); self.assertFalse(o["flips_true_number"])
        self.assertEqual(o["lights_lit"], 0); self.assertIsNone(o["price"])
    def test_empty(self):
        r = reg([]); r["declared_counts"]["uncovered"] = 4
        o = check_registry(fix(r)); self.assertEqual(o["status"], "pending")
        self.assertTrue(any("no_bankruptcies_record" in e for e in o["errors"]))
    def test_discharged_pct_mismatch(self):
        rs = base(); rs[0]["declared_discharged_pct"] = 50.0
        self.assertEqual(check_registry(reg(rs))["status"], "invalid")
    def test_uncovered_pct_mismatch(self):
        rs = base(); rs[1]["declared_undischarged_pct"] = 0.0
        self.assertEqual(check_registry(reg(rs))["status"], "invalid")
    def test_uncovered_not_derived(self):
        rs = base(); rs[0].update(undischarged_bankruptcies=3, declared_undischarged_pct=15.0)
        self.assertEqual(check_registry(reg(rs))["status"], "invalid")
    def test_discharged_exceeds_total(self):
        rs = base(); rs[0].update(discharged_bankruptcies=21, declared_discharged_pct=105.0, undischarged_bankruptcies=0, declared_undischarged_pct=0.0)
        self.assertEqual(check_registry(reg(rs))["status"], "invalid")
    def test_bankruptcies_not_100(self):
        rs = base(); rs[0]["source_discharge_pct"] = 90.0
        self.assertEqual(check_registry(reg(rs))["status"], "invalid")
    def test_critical_exceeds_total(self):
        rs = base(); rs[0].update(critical_bankruptcies=21, critical_discharged=5)
        self.assertEqual(check_registry(reg(rs))["status"], "invalid")
    def test_critical_discharged_exceeds(self):
        rs = base(); rs[0].update(critical_discharged=6)
        self.assertEqual(check_registry(reg(rs))["status"], "invalid")
    def test_bool_counts(self):
        rs = base(); rs[0]["discharged_bankruptcies"] = True
        self.assertEqual(check_registry(reg(rs))["status"], "invalid")
    def test_under_rate_low_discharged(self):
        rs = base(); rs[0].update(discharged_bankruptcies=17, declared_discharged_pct=85.0, undischarged_bankruptcies=3, declared_undischarged_pct=15.0, max_undischarged_pct=15)
        r = reg(rs); r["declared_counts"].update(uncovered=1, under_rate=1)
        o = check_registry(fix(r)); self.assertEqual(o["status"], "pending", o)
        self.assertIn("junshi-bankruptcies-1", o["under_rate_ids"])
    def test_under_rate_small_sample(self):
        rs = base(); rs[0].update(total_bankruptcies=8, discharged_bankruptcies=8, declared_discharged_pct=100.0, undischarged_bankruptcies=0, declared_undischarged_pct=0.0, critical_bankruptcies=2, critical_discharged=2)
        r = reg(rs); r["declared_counts"].update(uncovered=1, under_rate=1)
        self.assertEqual(check_registry(fix(r))["status"], "pending")
    def test_unresolved_uncovered_over(self):
        rs = base(); rs[0].update(discharged_bankruptcies=18, declared_discharged_pct=90.0, undischarged_bankruptcies=2, declared_undischarged_pct=10.0, max_undischarged_pct=5)
        r = reg(rs); r["declared_counts"].update(uncovered=1, unresolved=1)
        o = check_registry(fix(r)); self.assertEqual(o["status"], "pending", o)
        self.assertIn("junshi-bankruptcies-1", o["unresolved_ids"])
    def test_unresolved_critical_uncovered(self):
        rs = base(); rs[0].update(critical_discharged=4)
        r = reg(rs); r["declared_counts"].update(uncovered=1, unresolved=1)
        o = check_registry(fix(r)); self.assertEqual(o["status"], "pending", o)
        self.assertIn("junshi-bankruptcies-1", o["unresolved_ids"])
    def test_missing_layer(self):
        rs = base()[:3]; r = reg(rs); r["declared_counts"]["uncovered"] = 1
        o = check_registry(fix(r)); self.assertEqual(o["status"], "pending")
        self.assertEqual(o["uncovered_bankruptcies_layers"], ["country"])
    def test_duplicate_active_layer(self):
        rs = base(); rs[3] = rec(4, "personal")
        self.assertEqual(check_registry(reg(rs))["status"], "invalid")
    def test_self_verify(self):
        rs = base(); rs[0]["discharged_by"] = "liudi-seat"
        self.assertEqual(check_registry(reg(rs))["status"], "invalid")
    def test_proposed_pending(self):
        rs = base(); rs[3].update(status="proposed", discharged_by=None)
        r = reg(rs); r["declared_counts"].update(uncovered=1, indischarged=1)
        self.assertEqual(check_registry(fix(r))["status"], "pending")
    def test_synthetic_price_flip_lights(self):
        for kw in ({"synthetic": True}, {"price": 1}, {"flips_true_number": True}, {"lights_lit": 1}, {"true_number": "1/31"}):
            self.assertEqual(check_registry(reg(**kw))["status"], "invalid", kw)
    def test_credential_rejected(self):
        rs = base(); rs[0]["api_key"] = "x"
        self.assertEqual(check_registry(reg(rs))["status"], "invalid")
    def test_hash_tamper(self):
        r = reg(); r["declared_by"] = "sentinel"
        self.assertEqual(check_registry(r)["status"], "invalid")
    def test_counts_mismatch(self):
        r = reg(); r["declared_counts"]["active"] = 3
        self.assertEqual(check_registry(fix(r))["status"], "invalid")
    def test_no_network_imports(self):
        src = pathlib.Path(__file__).with_name("junshi_bankruptcies_check.py").read_text()
        for bad in ("urllib", "requests", "socket", "subprocess"):
            self.assertNotIn(bad, src)
    def test_main_dry_run(self):
        self.assertEqual(main([]), 1)
if __name__ == "__main__":
    unittest.main()
