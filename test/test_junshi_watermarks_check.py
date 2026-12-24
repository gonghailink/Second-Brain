import copy, hashlib, unittest
import junshi_watermarks_check as m

GATES = ["roles", "seal", "questions", "rubric", "scoring", "judgement", "light", "registry"]

def rec(i, gate, lag_min=10, **kw):
    # source latest 00:50, watermark = 00:50 - lag_min, recorded 00:5i
    wm_min = 50 - lag_min
    e = {"watermark_id": f"junshi-watermark-{i}", "gate": gate,
         "source_ref": f"source register entry {i}",
         "source_hash": hashlib.sha256(f"source-{i}".encode()).hexdigest(),
         "source_latest_at": "2026-12-25T00:50:00+08:00",
         "ingested_watermark_at": f"2026-12-25T00:{wm_min:02d}:00+08:00",
         "declared_lag_seconds": lag_min * 60, "max_lag_seconds": 3600,
         "status": "active", "recorded_by": "liudi-seat",
         "verified_by": "sentinel",
         "recorded_at": f"2026-12-25T00:5{i}:00+08:00",
         "retired_reason": None, "contains_answer_key": False,
         "contains_sealed_content": False}
    e.update(kw)
    return e

def registry(records, **kw):
    counts = {"total": len(records),
              "active": sum(1 for r in records if r["status"] == "active"),
              "retired": sum(1 for r in records if r["status"] == "retired"),
              "proposed": sum(1 for r in records if r["status"] == "proposed"),
              "uncovered": 0, "stale": 0, "incomplete": 0}
    reg = {"set_id": "junshi-blind-v2",
           "registry_id": "junshi-blind-v2-watermarks-1",
           "declared_at": "2026-12-25T01:00:00+08:00",
           "declared_by": "deeprhys-chair", "records": records,
           "declared_counts": counts, "true_number": "0/31", "price": None,
           "synthetic": False, "flips_true_number": False, "lights_lit": 0}
    reg.update(kw)
    reg["registry_hash"] = "0" * 64
    probe = m.check_registry(copy.deepcopy(reg))
    if probe["counts"]:
        reg["declared_counts"] = probe["counts"]
    reg["registry_hash"] = m.registry_digest(reg)
    return reg

def full(**kw):
    return registry([rec(i + 1, g, **kw) for i, g in enumerate(GATES)])

class TestWatermarks(unittest.TestCase):
    def test_valid_full(self):
        r = m.check_registry(full())
        self.assertEqual(r["status"], "valid", r)
        self.assertEqual(r["true_number"], "0/31")
        self.assertFalse(r["flips_true_number"])
        self.assertIsNone(r["price"])
        self.assertEqual(r["lights_lit"], 0)

    def test_empty_pending(self):
        r = m.check_registry(registry([]))
        self.assertEqual(r["status"], "pending")
        self.assertEqual(sorted(r["uncovered_gates"]), sorted(GATES))

    def test_missing_gate(self):
        r = m.check_registry(registry([rec(i + 1, g) for i, g in enumerate(GATES[:-1])]))
        self.assertEqual(r["status"], "pending")
        self.assertEqual(r["uncovered_gates"], ["registry"])

    def test_lag_mismatch(self):
        reg = full(); reg["records"][0]["declared_lag_seconds"] = 1
        reg["registry_hash"] = m.registry_digest(reg)
        self.assertEqual(m.check_registry(reg)["status"], "invalid")

    def test_stale_pending(self):
        # lag 40min=2400 > max set 1800 via kw on all
        r = m.check_registry(full(lag_min=40, max_lag_seconds=1800))
        self.assertEqual(r["status"], "pending")
        self.assertEqual(len(r["stale_ids"]), 8)

    def test_exact_max_lag_covers(self):
        r = m.check_registry(full(lag_min=30, max_lag_seconds=1800))
        self.assertEqual(r["status"], "valid", r)

    def test_zero_lag_covers(self):
        r = m.check_registry(full(lag_min=0))
        self.assertEqual(r["status"], "valid", r)

    def test_future_watermark_invalid(self):
        reg = full()
        reg["records"][0]["ingested_watermark_at"] = "2026-12-25T00:55:00+08:00"
        reg["records"][0]["declared_lag_seconds"] = 0
        reg["registry_hash"] = m.registry_digest(reg)
        r = m.check_registry(reg)
        self.assertEqual(r["status"], "invalid")
        self.assertTrue(any("future data" in e for e in r["errors"]))

    def test_source_after_recorded_invalid(self):
        reg = full()
        reg["records"][0]["source_latest_at"] = "2026-12-25T00:59:00+08:00"
        reg["records"][0]["declared_lag_seconds"] = 19 * 60
        reg["registry_hash"] = m.registry_digest(reg)
        self.assertEqual(m.check_registry(reg)["status"], "invalid")

    def test_max_lag_too_small_invalid(self):
        reg = full(); reg["records"][0]["max_lag_seconds"] = 30
        reg["registry_hash"] = m.registry_digest(reg)
        self.assertEqual(m.check_registry(reg)["status"], "invalid")

    def test_bool_lag_invalid(self):
        reg = full(); reg["records"][0]["declared_lag_seconds"] = True
        reg["registry_hash"] = m.registry_digest(reg)
        self.assertEqual(m.check_registry(reg)["status"], "invalid")

    def test_naive_datetime_invalid(self):
        reg = full(); reg["records"][0]["ingested_watermark_at"] = "2026-12-25T00:40:00"
        reg["registry_hash"] = m.registry_digest(reg)
        self.assertEqual(m.check_registry(reg)["status"], "invalid")

    def test_self_verified_invalid(self):
        reg = full(); reg["records"][0]["verified_by"] = "liudi-seat"
        reg["registry_hash"] = m.registry_digest(reg)
        self.assertEqual(m.check_registry(reg)["status"], "invalid")

    def test_duplicate_gate_invalid(self):
        recs = [rec(i + 1, g) for i, g in enumerate(GATES)] + [rec(9, "roles")]
        recs[8]["recorded_at"] = "2026-12-25T00:59:00+08:00"
        self.assertEqual(m.check_registry(registry(recs))["status"], "invalid")

    def test_duplicate_hash_invalid(self):
        reg = full()
        reg["records"][1]["source_hash"] = reg["records"][0]["source_hash"]
        reg["registry_hash"] = m.registry_digest(reg)
        self.assertEqual(m.check_registry(reg)["status"], "invalid")

    def test_proposed_pending(self):
        recs = [rec(i + 1, g) for i, g in enumerate(GATES)]
        recs[0].update(status="proposed", verified_by=None)
        self.assertEqual(m.check_registry(registry(recs))["status"], "pending")

    def test_retired_needs_reason(self):
        recs = [rec(i + 1, g) for i, g in enumerate(GATES)]
        recs[0].update(status="retired", verified_by=None)
        self.assertEqual(m.check_registry(registry(recs))["status"], "invalid")

    def test_answer_key_invalid(self):
        reg = full(); reg["records"][0]["contains_answer_key"] = True
        reg["registry_hash"] = m.registry_digest(reg)
        self.assertEqual(m.check_registry(reg)["status"], "invalid")

    def test_credential_rejected(self):
        reg = full(); reg["records"][0]["api_key"] = "x"
        reg["registry_hash"] = m.registry_digest(reg)
        self.assertEqual(m.check_registry(reg)["status"], "invalid")

    def test_synthetic_price_flips_invalid(self):
        self.assertEqual(m.check_registry(full(synthetic=True))["status"], "invalid")
        self.assertEqual(m.check_registry(full(price=15))["status"], "invalid")
        self.assertEqual(m.check_registry(full(flips_true_number=True))["status"], "invalid")
        self.assertEqual(m.check_registry(full(lights_lit=1))["status"], "invalid")
        self.assertEqual(m.check_registry(full(true_number="1/31"))["status"], "invalid")

    def test_counts_mismatch_invalid(self):
        reg = full(); reg["declared_counts"]["stale"] = 2
        reg["registry_hash"] = m.registry_digest(reg)
        self.assertEqual(m.check_registry(reg)["status"], "invalid")

    def test_hash_mismatch_invalid(self):
        reg = full(); reg["registry_hash"] = "f" * 64
        self.assertEqual(m.check_registry(reg)["status"], "invalid")

    def test_dry_run_hold(self):
        self.assertEqual(m.main([]), 1)

    def test_no_network_source(self):
        src = open(m.__file__).read()
        for bad in ("urllib", "requests", "socket", "subprocess"):
            self.assertNotIn(bad, src)

if __name__ == "__main__":
    unittest.main()
