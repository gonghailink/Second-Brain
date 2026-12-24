import hashlib, unittest
from junshi_freshness_check import check_registry, registry_digest, GATES

def h(n): return hashlib.sha256(str(n).encode()).hexdigest()
def item(i, gate, **kw):
    e = {"freshness_id": f"junshi-freshness-{i}", "gate": gate,
         "artifact_ref": f"artifacts/{gate}-register.json", "artifact_hash": h(i),
         "observed_at": "2026-12-25T00:00:00+08:00", "max_age_hours": 24,
         "declared_age_hours": 1.0, "status": "active",
         "recorded_by": "liudi-seat", "verified_by": "sentinel",
         "recorded_at": "2026-12-25T00:30:00+08:00", "retired_reason": None,
         "contains_answer_key": False, "contains_sealed_content": False}
    e.update(kw); return e
def counts_for(items, uncovered=0, stale=0, incomplete=0):
    return {"total": len(items),
            "active": sum(e["status"] == "active" for e in items),
            "retired": sum(e["status"] == "retired" for e in items),
            "proposed": sum(e["status"] == "proposed" for e in items),
            "uncovered": uncovered, "stale": stale, "incomplete": incomplete}
def reg(items=None, counts=None, **kw):
    items = items if items is not None else [item(i+1, g) for i, g in enumerate(sorted(GATES))]
    if counts is None:
        counts = counts_for(items)
    r = {"set_id": "junshi-blind-v2", "registry_id": "junshi-blind-v2-freshness-1",
         "declared_at": "2026-12-25T01:00:00+08:00", "declared_by": "deeprhys-chair",
         "records": items, "declared_counts": counts, "registry_hash": "",
         "true_number": "0/31", "price": None, "synthetic": False,
         "flips_true_number": False, "lights_lit": 0}
    r.update(kw); r["registry_hash"] = registry_digest(r); return r
def full(): return [item(i+1, g) for i, g in enumerate(sorted(GATES))]

class T(unittest.TestCase):
    def test_valid(self):
        r = check_registry(reg()); self.assertEqual(r["status"], "valid", r)
        self.assertFalse(r["flips_true_number"]); self.assertEqual(r["true_number"], "0/31")
        self.assertEqual(r["lights_lit"], 0); self.assertIsNone(r["price"])
    def test_empty_pending(self):
        r = check_registry(reg([])); self.assertEqual(r["status"], "pending")
        self.assertEqual(len(r["uncovered_gates"]), 8)
        self.assertIn("no_freshness_record", r["errors"])
    def test_missing_gate(self):
        items = full()[:-1]
        r = check_registry(reg(items, counts_for(items, uncovered=1)))
        self.assertEqual(r["status"], "pending", r)
    def test_stale_active_pending_not_cover(self):
        items = full()
        items[0].update(observed_at="2026-12-23T00:00:00+08:00",
                        declared_age_hours=49.0,
                        recorded_at="2026-12-23T00:30:00+08:00")
        # recorded_at order: move stale record first is already first
        r = check_registry(reg(items, counts_for(items, uncovered=1, stale=1)))
        self.assertEqual(r["status"], "pending", r)
        self.assertEqual(r["stale_ids"], [items[0]["freshness_id"]])
    def test_age_lie_rejected(self):
        items = full(); items[0]["declared_age_hours"] = 0.1
        r = check_registry(reg(items, counts_for(items, uncovered=1, incomplete=1)))
        self.assertEqual(r["status"], "invalid")
    def test_future_observed_rejected(self):
        items = full(); items[0]["observed_at"] = "2026-12-25T02:00:00+08:00"
        self.assertEqual(check_registry(reg(items))["status"], "invalid")
    def test_recorded_before_observed(self):
        items = full(); items[0]["recorded_at"] = "2026-12-24T23:00:00+08:00"
        self.assertEqual(check_registry(reg(items))["status"], "invalid")
    def test_max_age_bounds_and_bool(self):
        for bad in (0, 721, True, 1.5):
            items = full(); items[0]["max_age_hours"] = bad
            self.assertEqual(check_registry(reg(items))["status"], "invalid", bad)
    def test_exact_max_age_is_fresh(self):
        items = full()
        for e in items:
            e.update(observed_at="2026-12-24T01:00:00+08:00",
                     declared_age_hours=24.0, max_age_hours=24,
                     recorded_at="2026-12-24T01:30:00+08:00")
        self.assertEqual(check_registry(reg(items))["status"], "valid")
    def test_self_verified(self):
        items = full(); items[0]["verified_by"] = "liudi-seat"
        r = check_registry(reg(items, counts_for(items, uncovered=1, incomplete=1)))
        self.assertEqual(r["status"], "invalid")
    def test_pipeline_recorder_rejected(self):
        items = full(); items[0]["recorded_by"] = "junshi-pipeline"
        self.assertEqual(check_registry(reg(items))["status"], "invalid")
    def test_dup_active_hash(self):
        items = full(); items[1]["artifact_hash"] = items[0]["artifact_hash"]
        r = check_registry(reg(items, counts_for(items, uncovered=1, incomplete=1)))
        self.assertEqual(r["status"], "invalid")
    def test_second_active_same_gate(self):
        items = full(); items.append(item(99, sorted(GATES)[0]))
        r = check_registry(reg(items, counts_for(items, incomplete=1)))
        self.assertEqual(r["status"], "invalid")
    def test_proposed_pending(self):
        items = full(); items.append(item(99, "roles", status="proposed", verified_by=None))
        self.assertEqual(check_registry(reg(items))["status"], "pending")
    def test_proposed_with_verifier(self):
        items = full(); items.append(item(99, "roles", status="proposed"))
        self.assertEqual(check_registry(reg(items))["status"], "invalid")
    def test_retired_needs_reason(self):
        items = full(); items.append(item(99, "roles", status="retired", verified_by=None))
        self.assertEqual(check_registry(reg(items))["status"], "invalid")
    def test_credential_rejected_no_echo(self):
        r = reg(); r["records"][0]["api_key"] = "should-not-echo"
        r["registry_hash"] = registry_digest(r)
        out = check_registry(r); self.assertEqual(out["status"], "invalid")
        self.assertNotIn("should-not-echo", str(out))
    def test_price_flips_lights_true_number(self):
        self.assertEqual(check_registry(reg(price=1))["status"], "invalid")
        self.assertEqual(check_registry(reg(flips_true_number=True))["status"], "invalid")
        self.assertEqual(check_registry(reg(lights_lit=1))["status"], "invalid")
        self.assertEqual(check_registry(reg(true_number="1/31"))["status"], "invalid")
        self.assertEqual(check_registry(reg(synthetic=True))["status"], "invalid")
    def test_hash_tamper(self):
        r = reg(); r["declared_by"] = "sentinel"
        self.assertEqual(check_registry(r)["status"], "invalid")
    def test_counts_bool_and_stale_lie(self):
        c = counts_for(full()); c["total"] = True
        self.assertEqual(check_registry(reg(counts=c))["status"], "invalid")
        c = counts_for(full(), stale=1)
        self.assertEqual(check_registry(reg(counts=c))["status"], "invalid")
    def test_answer_key_flag(self):
        items = full(); items[0]["contains_answer_key"] = True
        self.assertEqual(check_registry(reg(items))["status"], "invalid")
    def test_naive_timestamps_rejected(self):
        items = full(); items[0]["observed_at"] = "2026-12-25T00:00:00"
        self.assertEqual(check_registry(reg(items))["status"], "invalid")

if __name__ == "__main__":
    unittest.main()
