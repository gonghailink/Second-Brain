import copy, hashlib, json, unittest
import junshi_sensitivity_check as m

def rec(i, layer, **kw):
    e = {"sensitivity_id": f"junshi-sensitivity-{i}", "layer": layer,
         "subject_ref": f"subject-{layer}-ref",
         "sensitivity_hash": hashlib.sha256(layer.encode()).hexdigest(),
         "total_perturbations": 20, "stable_perturbations": 18,
         "flipped_perturbations": 2, "declared_stable_pct": 90.0,
         "min_stable_pct": 80, "min_perturbations": 10,
         "critical_flips": 0, "magnitude_pct": 10,
         "tested_at": "2026-12-25T00:00:00+08:00",
         "status": "active", "recorded_by": "liudi-seat",
         "verified_by": "deeprhys-chair",
         "recorded_at": f"2026-12-25T01:0{i}:00+08:00",
         "retired_reason": None, "contains_answer_key": False,
         "contains_sealed_content": False}
    e.update(kw); return e

def reg(records=None):
    if records is None:
        records = [rec(i+1, l) for i, l in enumerate(["personal","company","listed","country"])]
    counts = {"total": len(records),
              "active": sum(r["status"]=="active" for r in records),
              "retired": sum(r["status"]=="retired" for r in records),
              "proposed": sum(r["status"]=="proposed" for r in records),
              "uncovered": 0, "under_rate": 0, "unresolved": 0, "incomplete": 0}
    # uncovered/under/unresolved/incomplete recomputed by caller cases via fix()
    r = {"set_id": "junshi-blind-v2", "registry_id": "junshi-blind-v2-sensitivity-1",
         "declared_at": "2026-12-25T02:00:00+08:00", "declared_by": "deeprhys-chair",
         "records": records, "declared_counts": counts, "registry_hash": "",
         "true_number": "0/31", "price": None, "synthetic": False,
         "flips_true_number": False, "lights_lit": 0}
    return fix(r)

def fix(r):
    # derive counts by a probe run with placeholder counts, then set real ones
    r["registry_hash"] = m.registry_digest(r)
    probe = m.check_registry(copy.deepcopy(r))
    # counts in probe reflect derived uncovered etc (declared mismatch error ignored)
    if probe["counts"]:
        r["declared_counts"] = probe["counts"]
    r["registry_hash"] = m.registry_digest(r)
    return r

class T(unittest.TestCase):
    def test_valid(self):
        r = m.check_registry(reg()); self.assertEqual(r["status"], "valid", r)
        self.assertEqual(r["true_number"], "0/31"); self.assertEqual(r["lights_lit"], 0)
        self.assertIsNone(r["price"]); self.assertFalse(r["flips_true_number"])
    def test_empty(self):
        r = m.check_registry(reg([])); self.assertEqual(r["status"], "pending")
        self.assertIn("no_sensitivity_record", r["errors"])
    def test_missing_layer(self):
        recs = [rec(i+1, l) for i, l in enumerate(["personal","company","listed"])]
        r = m.check_registry(reg(recs)); self.assertEqual(r["status"], "pending")
        self.assertEqual(r["uncovered_layers"], ["country"])
    def test_stable_pct_derived(self):
        recs = [rec(i+1, l) for i, l in enumerate(["personal","company","listed","country"])]
        recs[0]["declared_stable_pct"] = 99.0
        r = m.check_registry(reg(recs)); self.assertEqual(r["status"], "invalid")
    def test_stable_plus_flipped(self):
        recs = [rec(i+1, l) for i, l in enumerate(["personal","company","listed","country"])]
        recs[0]["flipped_perturbations"] = 5
        r = m.check_registry(reg(recs)); self.assertEqual(r["status"], "invalid")
    def test_small_sample_under(self):
        recs = [rec(i+1, l) for i, l in enumerate(["personal","company","listed","country"])]
        recs[0].update(total_perturbations=5, stable_perturbations=5,
                       flipped_perturbations=0, declared_stable_pct=100.0)
        r = m.check_registry(reg(recs)); self.assertEqual(r["status"], "pending")
        self.assertIn("junshi-sensitivity-1", r["under_rate_ids"])
    def test_low_stable_under(self):
        recs = [rec(i+1, l) for i, l in enumerate(["personal","company","listed","country"])]
        recs[0].update(stable_perturbations=10, flipped_perturbations=10,
                       declared_stable_pct=50.0)
        r = m.check_registry(reg(recs)); self.assertIn("junshi-sensitivity-1", r["under_rate_ids"])
    def test_exact_floor_ok(self):
        recs = [rec(i+1, l, stable_perturbations=16, flipped_perturbations=4,
                    declared_stable_pct=80.0) for i, l in enumerate(["personal","company","listed","country"])]
        r = m.check_registry(reg(recs)); self.assertEqual(r["status"], "valid", r)
    def test_critical_flip_unresolved(self):
        recs = [rec(i+1, l) for i, l in enumerate(["personal","company","listed","country"])]
        recs[0]["critical_flips"] = 1
        r = m.check_registry(reg(recs)); self.assertEqual(r["status"], "pending")
        self.assertIn("junshi-sensitivity-1", r["unresolved_ids"])
    def test_critical_exceeds_flipped(self):
        recs = [rec(i+1, l) for i, l in enumerate(["personal","company","listed","country"])]
        recs[0]["critical_flips"] = 3
        r = m.check_registry(reg(recs)); self.assertEqual(r["status"], "invalid")
    def test_bool_count(self):
        recs = [rec(i+1, l) for i, l in enumerate(["personal","company","listed","country"])]
        recs[0]["stable_perturbations"] = True
        r = m.check_registry(reg(recs)); self.assertEqual(r["status"], "invalid")
    def test_self_verify(self):
        recs = [rec(i+1, l) for i, l in enumerate(["personal","company","listed","country"])]
        recs[0]["verified_by"] = "liudi-seat"
        r = m.check_registry(reg(recs)); self.assertEqual(r["status"], "invalid")
    def test_dup_layer(self):
        recs = [rec(i+1, l) for i, l in enumerate(["personal","personal","listed","country"])]
        recs[1]["sensitivity_hash"] = hashlib.sha256(b"x").hexdigest()
        r = m.check_registry(reg(recs)); self.assertEqual(r["status"], "invalid")
    def test_magnitude_range(self):
        recs = [rec(i+1, l) for i, l in enumerate(["personal","company","listed","country"])]
        recs[0]["magnitude_pct"] = 80
        r = m.check_registry(reg(recs)); self.assertEqual(r["status"], "invalid")
    def test_min_stable_floor(self):
        recs = [rec(i+1, l) for i, l in enumerate(["personal","company","listed","country"])]
        recs[0]["min_stable_pct"] = 30
        r = m.check_registry(reg(recs)); self.assertEqual(r["status"], "invalid")
    def test_credential_rejected(self):
        r0 = reg(); r0["records"][0]["api_key"] = "x"
        r = m.check_registry(fix(r0)); self.assertEqual(r["status"], "invalid")
    def test_synthetic(self):
        r0 = reg(); r0["synthetic"] = True
        r = m.check_registry(fix(r0)); self.assertEqual(r["status"], "invalid")
    def test_flips_claim(self):
        r0 = reg(); r0["flips_true_number"] = True
        r = m.check_registry(fix(r0)); self.assertEqual(r["status"], "invalid")
    def test_lights_claim(self):
        r0 = reg(); r0["lights_lit"] = 1
        r = m.check_registry(fix(r0)); self.assertEqual(r["status"], "invalid")
    def test_true_number_claim(self):
        r0 = reg(); r0["true_number"] = "1/31"
        r = m.check_registry(fix(r0)); self.assertEqual(r["status"], "invalid")
    def test_proposed_incomplete(self):
        recs = [rec(i+1, l) for i, l in enumerate(["personal","company","listed","country"])]
        recs.append(rec(5, "personal", status="proposed", verified_by=None,
                        recorded_at="2026-12-25T01:09:00+08:00",
                        sensitivity_hash=hashlib.sha256(b"p").hexdigest()))
        r = m.check_registry(reg(recs)); self.assertEqual(r["status"], "pending")
        self.assertIn("junshi-sensitivity-5", r["incomplete_ids"])
    def test_retired_needs_reason(self):
        recs = [rec(i+1, l) for i, l in enumerate(["personal","company","listed","country"])]
        recs.append(rec(5, "personal", status="retired",
                        recorded_at="2026-12-25T01:09:00+08:00",
                        sensitivity_hash=hashlib.sha256(b"p").hexdigest()))
        r = m.check_registry(reg(recs)); self.assertEqual(r["status"], "invalid")
    def test_hash_tamper(self):
        r0 = reg(); r0["records"][0]["magnitude_pct"] = 20
        r = m.check_registry(r0); self.assertEqual(r["status"], "invalid")
    def test_no_network_imports(self):
        src = open(m.__file__).read()
        for bad in ("urllib", "requests", "socket", "subprocess"):
            self.assertNotIn(bad, src)
    def test_main_dry(self):
        self.assertEqual(m.main([]), 1)
    def test_main_unreadable(self):
        self.assertEqual(m.main(["/nonexistent/x.json"]), 2)

if __name__ == "__main__":
    unittest.main()
