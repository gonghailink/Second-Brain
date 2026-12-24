import copy, hashlib, unittest
from datetime import datetime, timezone
import method_check as mc

NOW = datetime(2026, 12, 24, 20, 0, tzinfo=timezone.utc)
H = lambda s: hashlib.sha256(s.encode()).hexdigest()

def entry(n=1, kind="triangulation", stage="collect", **kw):
    e = {"method_id": f"M{n}", "kind": kind, "stage": stage,
         "scopes": ["national"], "version": "v1",
         "recipe_hash": H(f"recipe-{n}"), "recipe_bytes": 2048,
         "inputs": ["sources"], "min_independent_groups": 3,
         "requires_primary": True, "confidence_cap": 0.9,
         "falsifier_hash": H(f"falsifier-{n}"),
         "limitations_hash": H(f"limits-{n}"),
         "authored_by": "liudi-seat", "verified_by": "sentinel",
         "authored_at": "2026-12-24T08:00:00+08:00",
         "verified_at": "2026-12-24T09:00:00+08:00",
         "status": "active", "supersedes": None,
         "retirement_reason_hash": None}
    e.update(kw)
    return e

def base_entries():
    return [
        entry(1),
        entry(2, "baseline_compare", "verify",
              inputs=["baseline", "sources"], min_independent_groups=2),
        entry(3, "contradiction_scan", "arbitrate",
              inputs=["claims", "sources"], min_independent_groups=2),
        entry(4, "bayesian_update", "conclude",
              inputs=["prior", "claims", "sources"]),
        entry(5, "falsification_test", "falsify", inputs=["claims"],
              min_independent_groups=1),
    ]

def make(entries=None):
    entries = base_entries() if entries is None else entries
    d = {"set_id": "junshi-blind-v2",
         "methods_id": "junshi-blind-v2-methods-1",
         "declared_at": "2026-12-24T19:00:00+08:00",
         "declared_by": "deeprhys-chair", "entries": entries,
         "declared_entries": len(entries),
         "declared_active": sum(1 for e in entries
                                if e.get("status") == "active"),
         "declared_retired": sum(1 for e in entries
                                 if e.get("status") == "retired"),
         "root_hash": mc.root_hash(entries),
         "true_number": "0/31", "price": None}
    d["manifest_hash"] = mc.canon_hash(d, "manifest_hash")
    return d

def fix(d):
    d["declared_entries"] = len(d["entries"])
    d["declared_active"] = sum(1 for e in d["entries"]
                               if e.get("status") == "active")
    d["declared_retired"] = sum(1 for e in d["entries"]
                                if e.get("status") == "retired")
    d["root_hash"] = mc.root_hash(d["entries"])
    d["manifest_hash"] = mc.canon_hash(d, "manifest_hash")
    return d

class T(unittest.TestCase):
    def chk(self, d, **kw):
        return mc.check_methods(d, as_of=NOW, **kw)

    def test_valid_registry(self):
        r = self.chk(make())
        self.assertEqual(r["status"], "valid_methods")
        self.assertEqual((r["entries"], r["active"], r["retired"]), (5, 5, 0))
        self.assertEqual(r["scope_stages"]["national"],
                         sorted(mc.STAGES))
        self.assertFalse(r["flips_true_number"])

    def test_vocab_pinned(self):
        self.assertEqual(mc.STAGES, ("collect", "verify", "arbitrate",
                                     "conclude", "falsify"))
        self.assertNotIn("conclude", mc.KIND_STAGES["triangulation"])
        self.assertEqual(mc.SCOPES,
                         {"personal", "company", "listed", "national"})

    def test_missing_stage_pending(self):
        es = base_entries()[:4]
        r = self.chk(make(es))
        self.assertEqual(r["status"], "pending")
        self.assertIn("method_stage_missing:national:falsify", r["pending"])

    def test_conclude_single_route_rejected(self):
        es = base_entries()
        es[3]["min_independent_groups"] = 1
        r = self.chk(fix(make(es)))
        self.assertIn("conclude_single_route:M4", r["errors"])

    def test_conclude_needs_primary_and_falsifier(self):
        es = base_entries()
        es[3]["requires_primary"] = False
        es[3]["falsifier_hash"] = None
        r = self.chk(fix(make(es)))
        self.assertIn("conclude_no_primary:M4", r["errors"])
        self.assertIn("conclude_no_falsifier:M4", r["errors"])

    def test_kind_stage_mismatch_and_inputs(self):
        es = base_entries()
        es[0]["stage"] = "conclude"
        es[1]["inputs"] = ["sources"]
        r = self.chk(fix(make(es)))
        self.assertIn("kind_stage_mismatch:M1", r["errors"])
        self.assertIn("kind_inputs_missing:M2", r["errors"])

    def test_absolute_confidence_rejected(self):
        es = base_entries()
        es[3]["confidence_cap"] = 1.0
        r = self.chk(fix(make(es)))
        self.assertIn("confidence_cap_bad:M4", r["errors"])
        es[3]["confidence_cap"] = 0.99
        r = self.chk(fix(make(es)))
        self.assertIn("conclude_confidence_overstated:M4", r["errors"])

    def test_self_verified_and_time_order(self):
        es = base_entries()
        es[0]["verified_by"] = "liudi-seat"
        es[1]["verified_at"] = "2026-12-24T07:00:00+08:00"
        r = self.chk(fix(make(es)))
        self.assertIn("self_verified_method:M1", r["errors"])
        self.assertIn("verified_before_authored:M2", r["errors"])

    def test_duplicate_recipe_rejected(self):
        es = base_entries()
        es[1]["recipe_hash"] = es[0]["recipe_hash"]
        r = self.chk(fix(make(es)))
        self.assertIn("recipe_hash_duplicate:M2", r["errors"])

    def test_retired_needs_reason_and_supersede_chain(self):
        es = base_entries()
        old = entry(6, status="retired",
                    retirement_reason_hash=H("old-reason"))
        es.append(old)
        es[0]["supersedes"] = "M6"
        r = self.chk(fix(make(es)))
        self.assertEqual(r["status"], "valid_methods")
        self.assertEqual(r["retired"], 1)
        es[5]["status"] = "active"
        es[5]["retirement_reason_hash"] = None
        r = self.chk(fix(make(es)))
        self.assertIn("superseded_still_active:M1", r["errors"])

    def test_supersedes_unknown_and_cycle(self):
        es = base_entries()
        es[0]["supersedes"] = "M99"
        r = self.chk(fix(make(es)))
        self.assertIn("supersedes_unknown:M1", r["errors"])
        es[0]["supersedes"] = "M2"
        es[1]["supersedes"] = "M1"
        es[0]["status"] = es[1]["status"] = "retired"
        es[0]["retirement_reason_hash"] = H("r1")
        es[1]["retirement_reason_hash"] = H("r2")
        r = self.chk(fix(make(es)))
        self.assertTrue(any(e.startswith("supersedes_cycle")
                            for e in r["errors"]))

    def test_declared_counts_and_hash_drift(self):
        d = make()
        d["declared_active"] = 99
        d["manifest_hash"] = mc.canon_hash(d, "manifest_hash")
        r = self.chk(d)
        self.assertIn("declared_active_mismatch", r["errors"])
        d = make()
        d["entries"][0]["version"] = "v2"
        r = self.chk(d)
        self.assertIn("manifest_hash_mismatch", r["errors"])

    def test_synthetic_price_credential_rejected(self):
        d = make()
        d["synthetic"] = True
        d["price"] = 10
        d["entries"][0]["api_key"] = "x"
        r = self.chk(d)
        self.assertIn("synthetic_not_counted", r["errors"])
        self.assertIn("price_not_null", r["errors"])
        self.assertTrue(any(e.startswith("credential_or_content_fields")
                            for e in r["errors"]))

    def test_empty_pending_not_valid(self):
        r = self.chk(make([]))
        self.assertEqual(r["status"], "pending")
        self.assertIn("no_methods_recorded", r["pending"])
        self.assertEqual(r["true_number"], "0/31")

if __name__ == "__main__":
    unittest.main()
