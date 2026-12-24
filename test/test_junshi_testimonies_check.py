import copy, hashlib, unittest
import junshi_testimonies_check as m

def rec(i, layer, **kw):
    e = {"record_id": f"junshi-testimonies-{i}", "layer": layer,
         "subject_ref": f"subject-{layer}-ref",
         "record_hash": hashlib.sha256(f"h{i}".encode()).hexdigest(),
         "total_testimonies": 100, "corroborated_testimonies": 95, "declared_corroborated_pct": 95.0,
         "min_corroborated_pct": 80.0, "min_testimonies": 10,
         "uncorroborated_testimonies": 5, "declared_uncorroborated_pct": 5.0, "max_uncorroborated_pct": 20.0,
         "window_days": 90, "longest_verification_days": 3, "max_verification_days": 30,
         "measured_at": "2026-12-20T00:00:00+08:00", "status": "active",
         "recorded_by": "liudi-seat", "verified_by": "deeprhys-chair",
         "recorded_at": f"2026-12-2{i}T00:00:00+08:00",
         "retired_reason": None, "contains_answer_key": False,
         "contains_sealed_content": False}
    e.update(kw)
    return e

def reg(records=None, counts=None, **kw):
    if records is None:
        records = [rec(i + 1, l) for i, l in enumerate(
            ["personal", "company", "listed", "country"])]
    if counts is None:
        counts = {"total": len(records),
                  "active": sum(1 for r in records if r["status"] == "active"),
                  "retired": sum(1 for r in records if r["status"] == "retired"),
                  "proposed": sum(1 for r in records if r["status"] == "proposed"),
                  "uncovered": 0, "under_rate": 0, "unresolved": 0, "incomplete": 0}
    r = {"set_id": "junshi-blind-v2", "registry_id": "junshi-blind-v2-testimonies-1",
         "declared_at": "2026-12-25T00:00:00+08:00",
         "declared_by": "deeprhys-chair", "records": records,
         "declared_counts": counts, "registry_hash": "",
         "true_number": "0/31", "price": None, "synthetic": False,
         "flips_true_number": False, "lights_lit": 0}
    r.update(kw)
    r["registry_hash"] = m.registry_digest(r)
    return r

class T(unittest.TestCase):
    def test_valid(self):
        r = m.check_registry(reg())
        self.assertEqual(r["status"], "valid", r)
        self.assertEqual((r["true_number"], r["lights_lit"], r["price"],
                          r["flips_true_number"]), ("0/31", 0, None, False))
    def test_empty(self):
        r = m.check_registry(reg([], {"total": 0, "active": 0, "retired": 0,
            "proposed": 0, "uncovered": 4, "under_rate": 0,
            "unresolved": 0, "incomplete": 0}))
        self.assertEqual(r["status"], "pending")
        self.assertTrue(any("no_testimonies_record" in e for e in r["errors"]))
    def test_missing_layer(self):
        recs = [rec(i + 1, l) for i, l in enumerate(["personal", "company", "listed"])]
        c = {"total": 3, "active": 3, "retired": 0, "proposed": 0,
             "uncovered": 1, "under_rate": 0, "unresolved": 0, "incomplete": 0}
        r = m.check_registry(reg(recs, c))
        self.assertEqual(r["uncovered_layers"], ["country"])
    def test_good_pct_derived(self):
        recs = [rec(1, "personal", **{"declared_corroborated_pct": 99.0})] + \
               [rec(i + 2, l) for i, l in enumerate(["company", "listed", "country"])]
        self.assertEqual(m.check_registry(reg(recs))["status"], "invalid")
    def test_bad_hidden(self):
        recs = [rec(1, "personal", **{"uncorroborated_testimonies": 0, "declared_uncorroborated_pct": 0.0})] + \
               [rec(i + 2, l) for i, l in enumerate(["company", "listed", "country"])]
        self.assertEqual(m.check_registry(reg(recs))["status"], "invalid")
    def test_bad_pct_derived(self):
        recs = [rec(1, "personal", **{"declared_uncorroborated_pct": 0.0})] + \
               [rec(i + 2, l) for i, l in enumerate(["company", "listed", "country"])]
        self.assertEqual(m.check_registry(reg(recs))["status"], "invalid")
    def test_good_exceeds_total(self):
        recs = [rec(1, "personal", **{"corroborated_testimonies": 101, "declared_corroborated_pct": 100.0,
                "uncorroborated_testimonies": 0, "declared_uncorroborated_pct": 0.0})] + \
               [rec(i + 2, l) for i, l in enumerate(["company", "listed", "country"])]
        self.assertEqual(m.check_registry(reg(recs))["status"], "invalid")
    def test_bool_count(self):
        recs = [rec(1, "personal", **{"total_testimonies": True})] + \
               [rec(i + 2, l) for i, l in enumerate(["company", "listed", "country"])]
        self.assertEqual(m.check_registry(reg(recs))["status"], "invalid")
    def test_under_rate_small(self):
        recs = [rec(1, "personal", **{"total_testimonies": 5, "corroborated_testimonies": 5,
                "declared_corroborated_pct": 100.0, "uncorroborated_testimonies": 0, "declared_uncorroborated_pct": 0.0})] + \
               [rec(i + 2, l) for i, l in enumerate(["company", "listed", "country"])]
        c = {"total": 4, "active": 4, "retired": 0, "proposed": 0,
             "uncovered": 1, "under_rate": 1, "unresolved": 0, "incomplete": 0}
        r = m.check_registry(reg(recs, c))
        self.assertEqual(r["under_rate_ids"], ["junshi-testimonies-1"])
    def test_unresolved_bad_rate(self):
        recs = [rec(1, "personal", **{"corroborated_testimonies": 50, "declared_corroborated_pct": 50.0,
                "uncorroborated_testimonies": 50, "declared_uncorroborated_pct": 50.0, "min_corroborated_pct": 80.0})] + \
               [rec(i + 2, l) for i, l in enumerate(["company", "listed", "country"])]
        c = {"total": 4, "active": 4, "retired": 0, "proposed": 0,
             "uncovered": 1, "under_rate": 1, "unresolved": 1, "incomplete": 0}
        r = m.check_registry(reg(recs, c))
        self.assertIn("junshi-testimonies-1", r["unresolved_ids"])
    def test_unresolved_lag(self):
        recs = [rec(1, "personal", **{"longest_verification_days": 60})] + \
               [rec(i + 2, l) for i, l in enumerate(["company", "listed", "country"])]
        c = {"total": 4, "active": 4, "retired": 0, "proposed": 0,
             "uncovered": 1, "under_rate": 0, "unresolved": 1, "incomplete": 0}
        r = m.check_registry(reg(recs, c))
        self.assertEqual(r["unresolved_ids"], ["junshi-testimonies-1"])
    def test_lag_exceeds_window(self):
        recs = [rec(1, "personal", **{"longest_verification_days": 91})] + \
               [rec(i + 2, l) for i, l in enumerate(["company", "listed", "country"])]
        self.assertEqual(m.check_registry(reg(recs))["status"], "invalid")
    def test_self_verify(self):
        recs = [rec(1, "personal", verified_by="liudi-seat")] + \
               [rec(i + 2, l) for i, l in enumerate(["company", "listed", "country"])]
        self.assertEqual(m.check_registry(reg(recs))["status"], "invalid")
    def test_dup_layer(self):
        recs = [rec(1, "personal"), rec(2, "personal"),
                rec(3, "listed"), rec(4, "country")]
        self.assertEqual(m.check_registry(reg(recs))["status"], "invalid")
    def test_dup_hash(self):
        h = hashlib.sha256(b"same").hexdigest()
        recs = [rec(1, "personal", record_hash=h), rec(2, "company", record_hash=h),
                rec(3, "listed"), rec(4, "country")]
        self.assertEqual(m.check_registry(reg(recs))["status"], "invalid")
    def test_proposed_pending(self):
        recs = [rec(1, "personal", status="proposed", verified_by=None)] + \
               [rec(i + 2, l) for i, l in enumerate(["company", "listed", "country"])]
        c = {"total": 4, "active": 3, "retired": 0, "proposed": 1,
             "uncovered": 1, "under_rate": 0, "unresolved": 0, "incomplete": 1}
        r = m.check_registry(reg(recs, c))
        self.assertEqual(r["status"], "pending")
    def test_credential_rejected(self):
        r = reg(); r["records"][0]["api_key"] = "x"
        r["registry_hash"] = m.registry_digest(r)
        out = m.check_registry(r)
        self.assertEqual(out["status"], "invalid")
        self.assertNotIn('"x"', str(out["errors"]))
    def test_synthetic_price_flip(self):
        for kw in ({"synthetic": True}, {"price": 1},
                   {"flips_true_number": True}, {"lights_lit": 1},
                   {"true_number": "1/31"}):
            self.assertEqual(m.check_registry(reg(**kw))["status"], "invalid", kw)
    def test_hash_tamper(self):
        r = reg(); r["declared_by"] = "sentinel"
        self.assertEqual(m.check_registry(r)["status"], "invalid")
    def test_counts_tamper(self):
        r = reg(); r["declared_counts"] = dict(r["declared_counts"], total=99)
        r["registry_hash"] = m.registry_digest(r)
        self.assertEqual(m.check_registry(r)["status"], "invalid")
    def test_no_network_imports(self):
        src = open(m.__file__).read()
        for bad in ("urllib", "requests", "socket", "subprocess"):
            self.assertNotIn(bad, src)
    def test_main_no_arg(self):
        self.assertEqual(m.main([]), 1)

if __name__ == "__main__":
    unittest.main()
