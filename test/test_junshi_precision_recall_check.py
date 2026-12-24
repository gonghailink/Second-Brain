import copy, hashlib, json, unittest
import junshi_precision_recall_check as m

GATES = ["roles", "seal", "questions", "rubric", "scoring", "judgement", "light", "registry"]

def rec(i, gate, tp=90, fp=10, fn=10, tn=90, **kw):
    prec = tp * 100 / (tp + fp) if tp + fp else 0
    rec_ = tp * 100 / (tp + fn) if tp + fn else 0
    f1 = 2 * prec * rec_ / (prec + rec_) if prec + rec_ else 0
    e = {"precision_recall_id": f"junshi-precision-recall-{i}", "gate": gate,
         "matrix_ref": f"matrix register entry {i}",
         "matrix_hash": hashlib.sha256(f"matrix-{i}".encode()).hexdigest(),
         "true_positive": tp, "false_positive": fp,
         "false_negative": fn, "true_negative": tn,
         "declared_precision_pct": prec, "declared_recall_pct": rec_,
         "declared_f1_pct": f1, "declared_total_count": tp + fp + fn + tn,
         "min_precision_pct": 80, "min_recall_pct": 80,
         "status": "active", "recorded_by": "liudi-seat",
         "verified_by": "sentinel",
         "recorded_at": f"2026-12-25T00:{i:02d}:00+08:00",
         "retired_reason": None, "contains_answer_key": False,
         "contains_sealed_content": False}
    e.update(kw)
    return e

def registry(records, **kw):
    counts = {"total": len(records),
              "active": sum(1 for r in records if r["status"] == "active"),
              "retired": sum(1 for r in records if r["status"] == "retired"),
              "proposed": sum(1 for r in records if r["status"] == "proposed"),
              "uncovered": 0, "weak": 0, "undersampled": 0, "incomplete": 0}
    reg = {"set_id": "junshi-blind-v2",
           "registry_id": "junshi-blind-v2-precision-recall-1",
           "declared_at": "2026-12-25T01:00:00+08:00",
           "declared_by": "deeprhys-chair", "records": records,
           "declared_counts": counts, "true_number": "0/31", "price": None,
           "synthetic": False, "flips_true_number": False, "lights_lit": 0}
    reg.update(kw)
    # derive uncovered/weak/undersampled/incomplete by probing
    reg["registry_hash"] = "0" * 64
    probe = m.check_registry(copy.deepcopy(reg))
    if probe["counts"]:
        reg["declared_counts"] = probe["counts"]
    reg["registry_hash"] = m.registry_digest(reg)
    return reg

def full(**kw):
    return registry([rec(i + 1, g, **kw) for i, g in enumerate(GATES)])

class TestPrecisionRecall(unittest.TestCase):
    def test_valid_full(self):
        r = m.check_registry(full())
        self.assertEqual(r["status"], "valid", r)
        self.assertEqual(r["true_number"], "0/31")
        self.assertFalse(r["flips_true_number"])
        self.assertIsNone(r["price"])
        self.assertEqual(r["lights_lit"], 0)

    def test_empty_pending_all_gates(self):
        r = m.check_registry(registry([]))
        self.assertEqual(r["status"], "pending")
        self.assertEqual(sorted(r["uncovered_gates"]), sorted(GATES))
        self.assertTrue(any("no_precision_recall_record" in e for e in r["errors"]))

    def test_missing_gate_uncovered(self):
        r = m.check_registry(registry([rec(i + 1, g) for i, g in enumerate(GATES[:-1])]))
        self.assertEqual(r["status"], "pending")
        self.assertEqual(r["uncovered_gates"], ["registry"])

    def test_precision_mismatch(self):
        reg = full(); reg["records"][0]["declared_precision_pct"] = 99
        reg["registry_hash"] = m.registry_digest(reg)
        r = m.check_registry(reg)
        self.assertEqual(r["status"], "invalid")
        self.assertTrue(any("declared_precision_pct mismatch" in e for e in r["errors"]))

    def test_recall_mismatch(self):
        reg = full(); reg["records"][0]["declared_recall_pct"] = 50
        reg["registry_hash"] = m.registry_digest(reg)
        self.assertEqual(m.check_registry(reg)["status"], "invalid")

    def test_f1_mismatch(self):
        reg = full(); reg["records"][0]["declared_f1_pct"] = 10
        reg["registry_hash"] = m.registry_digest(reg)
        self.assertEqual(m.check_registry(reg)["status"], "invalid")

    def test_total_mismatch(self):
        reg = full(); reg["records"][0]["declared_total_count"] = 199
        reg["registry_hash"] = m.registry_digest(reg)
        self.assertEqual(m.check_registry(reg)["status"], "invalid")

    def test_low_recall_weak_pending(self):
        # tp90 fn90 -> recall 50 < 80, precision 90
        r = m.check_registry(registry([rec(i + 1, g, fn=90) for i, g in enumerate(GATES)]))
        self.assertEqual(r["status"], "pending")
        self.assertEqual(len(r["weak_ids"]), 8)

    def test_low_precision_weak_pending(self):
        r = m.check_registry(registry([rec(i + 1, g, fp=90) for i, g in enumerate(GATES)]))
        self.assertEqual(r["status"], "pending")
        self.assertEqual(len(r["weak_ids"]), 8)

    def test_exact_threshold_covers(self):
        # prec=rec=80 exactly
        r = m.check_registry(full(tp=80, fp=20, fn=20, tn=80))
        self.assertEqual(r["status"], "valid", r)

    def test_threshold_below_50_invalid(self):
        reg = full(); reg["records"][0]["min_recall_pct"] = 40
        reg["registry_hash"] = m.registry_digest(reg)
        self.assertEqual(m.check_registry(reg)["status"], "invalid")

    def test_undersampled_total(self):
        r = m.check_registry(full(tp=9, fp=1, fn=1, tn=9))
        self.assertEqual(r["status"], "pending")
        self.assertEqual(len(r["undersampled_ids"]), 8)

    def test_undersampled_positives(self):
        # total 200 but positives 10 < 20
        r = m.check_registry(full(tp=9, fp=1, fn=1, tn=189))
        self.assertEqual(r["status"], "pending")
        self.assertEqual(len(r["undersampled_ids"]), 8)

    def test_no_positives_invalid(self):
        reg = registry([rec(i + 1, g, tp=0, fn=0) for i, g in enumerate(GATES)])
        self.assertEqual(m.check_registry(reg)["status"], "invalid")

    def test_no_predicted_positives_invalid(self):
        reg = registry([rec(i + 1, g, tp=0, fp=0) for i, g in enumerate(GATES)])
        self.assertEqual(m.check_registry(reg)["status"], "invalid")

    def test_bool_count_invalid(self):
        reg = full(); reg["records"][0]["true_positive"] = True
        reg["registry_hash"] = m.registry_digest(reg)
        self.assertEqual(m.check_registry(reg)["status"], "invalid")

    def test_self_verified_invalid(self):
        reg = full(); reg["records"][0]["verified_by"] = "liudi-seat"
        reg["registry_hash"] = m.registry_digest(reg)
        self.assertEqual(m.check_registry(reg)["status"], "invalid")

    def test_pipeline_recorder_invalid(self):
        reg = full(); reg["records"][0]["recorded_by"] = "junshi-pipeline"
        reg["registry_hash"] = m.registry_digest(reg)
        self.assertEqual(m.check_registry(reg)["status"], "invalid")

    def test_duplicate_gate_active_invalid(self):
        recs = [rec(i + 1, g) for i, g in enumerate(GATES)] + [rec(9, "roles")]
        recs[8]["recorded_at"] = "2026-12-25T00:09:00+08:00"
        self.assertEqual(m.check_registry(registry(recs))["status"], "invalid")

    def test_duplicate_hash_invalid(self):
        reg = full()
        reg["records"][1]["matrix_hash"] = reg["records"][0]["matrix_hash"]
        reg["registry_hash"] = m.registry_digest(reg)
        self.assertEqual(m.check_registry(reg)["status"], "invalid")

    def test_proposed_pending_no_verifier(self):
        recs = [rec(i + 1, g) for i, g in enumerate(GATES)]
        recs[0].update(status="proposed", verified_by=None)
        r = m.check_registry(registry(recs))
        self.assertEqual(r["status"], "pending")

    def test_proposed_with_verifier_invalid(self):
        recs = [rec(i + 1, g) for i, g in enumerate(GATES)]
        recs[0].update(status="proposed")
        self.assertEqual(m.check_registry(registry(recs))["status"], "invalid")

    def test_retired_needs_reason(self):
        recs = [rec(i + 1, g) for i, g in enumerate(GATES)]
        recs[0].update(status="retired", verified_by=None)
        self.assertEqual(m.check_registry(registry(recs))["status"], "invalid")

    def test_answer_key_flag_invalid(self):
        reg = full(); reg["records"][0]["contains_answer_key"] = True
        reg["registry_hash"] = m.registry_digest(reg)
        self.assertEqual(m.check_registry(reg)["status"], "invalid")

    def test_credential_field_rejected(self):
        reg = full(); reg["records"][0]["api_key"] = "x"
        reg["registry_hash"] = m.registry_digest(reg)
        r = m.check_registry(reg)
        self.assertEqual(r["status"], "invalid")
        self.assertTrue(any("credential" in e for e in r["errors"]))

    def test_synthetic_invalid(self):
        reg = full(synthetic=True)
        self.assertEqual(m.check_registry(reg)["status"], "invalid")

    def test_price_and_flips_invalid(self):
        self.assertEqual(m.check_registry(full(price=15))["status"], "invalid")
        self.assertEqual(m.check_registry(full(flips_true_number=True))["status"], "invalid")
        self.assertEqual(m.check_registry(full(lights_lit=1))["status"], "invalid")
        self.assertEqual(m.check_registry(full(true_number="1/31"))["status"], "invalid")

    def test_counts_mismatch_invalid(self):
        reg = full(); reg["declared_counts"]["weak"] = 3
        reg["registry_hash"] = m.registry_digest(reg)
        self.assertEqual(m.check_registry(reg)["status"], "invalid")

    def test_registry_hash_mismatch(self):
        reg = full(); reg["registry_hash"] = "f" * 64
        self.assertEqual(m.check_registry(reg)["status"], "invalid")

    def test_recorded_after_declared_invalid(self):
        reg = full(); reg["records"][7]["recorded_at"] = "2026-12-25T02:00:00+08:00"
        reg["registry_hash"] = m.registry_digest(reg)
        self.assertEqual(m.check_registry(reg)["status"], "invalid")

    def test_dry_run_hold(self):
        self.assertEqual(m.main([]), 1)

    def test_no_network_source(self):
        src = open(m.__file__).read()
        for bad in ("urllib", "requests", "socket", "subprocess"):
            self.assertNotIn(bad, src)

if __name__ == "__main__":
    unittest.main()
