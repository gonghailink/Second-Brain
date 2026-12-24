import copy, hashlib, json, unittest
import junshi_citations_check as m

def rec(i, layer, **kw):
    e = {"citation_id": f"junshi-citation-{i}", "layer": layer,
         "subject_ref": f"subject-{layer}-ref",
         "citation_hash": hashlib.sha256(layer.encode()).hexdigest(),
         "total_citations": 20, "verified_citations": 18,
         "declared_unverified": 2, "declared_verified_pct": 90.0,
         "min_verified_pct": 80, "min_citations": 10,
         "broken_citations": 1, "declared_broken_pct": 5.0,
         "max_broken_pct": 10,
         "critical_citations": 3, "critical_verified": 3,
         "verified_at": "2026-12-25T00:00:00+08:00",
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
    r = {"set_id": "junshi-blind-v2", "registry_id": "junshi-blind-v2-citations-1",
         "declared_at": "2026-12-25T02:00:00+08:00", "declared_by": "deeprhys-chair",
         "records": records, "declared_counts": counts, "registry_hash": "",
         "true_number": "0/31", "price": None, "synthetic": False,
         "flips_true_number": False, "lights_lit": 0}
    return fix(r)

def fix(r):
    r["registry_hash"] = m.registry_digest(r)
    probe = m.check_registry(copy.deepcopy(r))
    if probe["counts"]:
        r["declared_counts"] = probe["counts"]
    r["registry_hash"] = m.registry_digest(r)
    return r

def four(**kw):
    return [rec(i+1, l, **kw) for i, l in enumerate(["personal","company","listed","country"])]

class T(unittest.TestCase):
    def test_valid(self):
        r = m.check_registry(reg()); self.assertEqual(r["status"], "valid", r)
        self.assertEqual(r["true_number"], "0/31"); self.assertEqual(r["lights_lit"], 0)
        self.assertIsNone(r["price"]); self.assertFalse(r["flips_true_number"])
    def test_empty(self):
        r = m.check_registry(reg([])); self.assertEqual(r["status"], "pending")
        self.assertIn("no_citation_record", r["errors"])
        self.assertEqual(len(r["uncovered_layers"]), 4)
    def test_missing_layer(self):
        recs = [rec(i+1, l) for i, l in enumerate(["personal","company","listed"])]
        r = m.check_registry(reg(recs)); self.assertEqual(r["status"], "pending")
        self.assertEqual(r["uncovered_layers"], ["country"])
    def test_verified_pct_derived(self):
        recs = four(); recs[0]["declared_verified_pct"] = 99.0
        self.assertEqual(m.check_registry(reg(recs))["status"], "invalid")
    def test_unverified_derived(self):
        recs = four(); recs[0]["declared_unverified"] = 0
        self.assertEqual(m.check_registry(reg(recs))["status"], "invalid")
    def test_broken_pct_derived(self):
        recs = four(); recs[0]["declared_broken_pct"] = 1.0
        self.assertEqual(m.check_registry(reg(recs))["status"], "invalid")
    def test_verified_exceeds_total(self):
        recs = four(); recs[0].update(verified_citations=21,
            declared_unverified=-1, declared_verified_pct=105.0)
        self.assertEqual(m.check_registry(reg(recs))["status"], "invalid")
    def test_broken_exceeds_unverified(self):
        recs = four(); recs[0].update(broken_citations=3,
                                       declared_broken_pct=15.0)
        self.assertEqual(m.check_registry(reg(recs))["status"], "invalid")
    def test_small_total_under(self):
        recs = four(); recs[0].update(total_citations=9,
            verified_citations=9, declared_unverified=0,
            declared_verified_pct=100.0, broken_citations=0,
            declared_broken_pct=0.0, critical_citations=2,
            critical_verified=2)
        r = m.check_registry(reg(recs)); self.assertEqual(r["status"], "pending")
        self.assertIn("junshi-citation-1", r["under_rate_ids"])
    def test_low_verified_under(self):
        recs = four(); recs[0].update(verified_citations=10,
            declared_unverified=10, declared_verified_pct=50.0,
            broken_citations=1, declared_broken_pct=5.0)
        r = m.check_registry(reg(recs))
        self.assertIn("junshi-citation-1", r["under_rate_ids"])
    def test_exact_floors_ok(self):
        recs = four(total_citations=10, verified_citations=8,
            declared_unverified=2, declared_verified_pct=80.0,
            broken_citations=1, declared_broken_pct=10.0,
            critical_citations=2, critical_verified=2)
        r = m.check_registry(reg(recs)); self.assertEqual(r["status"], "valid", r)
    def test_broken_over_unresolved(self):
        recs = four(); recs[0].update(broken_citations=2,
                                       declared_broken_pct=10.0, max_broken_pct=5)
        r = m.check_registry(reg(recs)); self.assertEqual(r["status"], "pending")
        self.assertIn("junshi-citation-1", r["unresolved_ids"])
    def test_critical_unverified_unresolved(self):
        recs = four(); recs[0]["critical_verified"] = 2
        r = m.check_registry(reg(recs)); self.assertEqual(r["status"], "pending")
        self.assertIn("junshi-citation-1", r["unresolved_ids"])
    def test_critical_verified_exceeds(self):
        recs = four(); recs[0]["critical_verified"] = 4
        self.assertEqual(m.check_registry(reg(recs))["status"], "invalid")
    def test_bool_count(self):
        recs = four(); recs[0]["verified_citations"] = True
        self.assertEqual(m.check_registry(reg(recs))["status"], "invalid")
    def test_self_verify(self):
        recs = four(); recs[0]["verified_by"] = "liudi-seat"
        self.assertEqual(m.check_registry(reg(recs))["status"], "invalid")
    def test_dup_layer(self):
        recs = [rec(i+1, l) for i, l in enumerate(["personal","personal","listed","country"])]
        recs[1]["citation_hash"] = hashlib.sha256(b"x").hexdigest()
        self.assertEqual(m.check_registry(reg(recs))["status"], "invalid")
    def test_max_broken_range(self):
        recs = four(); recs[0]["max_broken_pct"] = 80
        self.assertEqual(m.check_registry(reg(recs))["status"], "invalid")
    def test_min_verified_floor(self):
        recs = four(); recs[0]["min_verified_pct"] = 30
        self.assertEqual(m.check_registry(reg(recs))["status"], "invalid")
    def test_min_citations_floor(self):
        recs = four(); recs[0]["min_citations"] = 5
        self.assertEqual(m.check_registry(reg(recs))["status"], "invalid")
    def test_credential_rejected(self):
        r0 = reg(); r0["records"][0]["api_key"] = "x"
        self.assertEqual(m.check_registry(fix(r0))["status"], "invalid")
    def test_synthetic(self):
        r0 = reg(); r0["synthetic"] = True
        self.assertEqual(m.check_registry(fix(r0))["status"], "invalid")
    def test_flips_claim(self):
        r0 = reg(); r0["flips_true_number"] = True
        self.assertEqual(m.check_registry(fix(r0))["status"], "invalid")
    def test_lights_claim(self):
        r0 = reg(); r0["lights_lit"] = 1
        self.assertEqual(m.check_registry(fix(r0))["status"], "invalid")
    def test_true_number_claim(self):
        r0 = reg(); r0["true_number"] = "1/31"
        self.assertEqual(m.check_registry(fix(r0))["status"], "invalid")
    def test_proposed_incomplete(self):
        recs = four()
        recs.append(rec(5, "personal", status="proposed", verified_by=None,
                        recorded_at="2026-12-25T01:09:00+08:00",
                        citation_hash=hashlib.sha256(b"p").hexdigest()))
        r = m.check_registry(reg(recs)); self.assertEqual(r["status"], "pending")
        self.assertIn("junshi-citation-5", r["incomplete_ids"])
    def test_retired_needs_reason(self):
        recs = four()
        recs.append(rec(5, "personal", status="retired",
                        recorded_at="2026-12-25T01:09:00+08:00",
                        citation_hash=hashlib.sha256(b"p").hexdigest()))
        self.assertEqual(m.check_registry(reg(recs))["status"], "invalid")
    def test_hash_tamper(self):
        r0 = reg(); r0["records"][0]["max_broken_pct"] = 9
        self.assertEqual(m.check_registry(r0)["status"], "invalid")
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
