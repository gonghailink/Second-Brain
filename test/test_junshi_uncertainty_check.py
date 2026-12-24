#!/usr/bin/env python3
import copy, hashlib, pathlib, unittest
from junshi_uncertainty_check import check_registry, main, registry_digest

LAYERS = ["personal", "company", "listed", "country"]

def rec(i, layer, **kw):
    e = {"uncertainty_id": f"junshi-uncertainty-{i}", "layer": layer,
         "subject_ref": f"uncertainty-subject-{layer}-real",
         "uncertainty_hash": hashlib.sha256(f"u-{i}".encode()).hexdigest(),
         "total_forecasts": 100, "interval_covered": 88,
         "declared_coverage_pct": 88.0, "nominal_coverage_pct": 90,
         "max_coverage_gap_pct": 5, "min_forecasts": 50,
         "wide_intervals": 10, "declared_wide_pct": 10.0, "max_wide_pct": 20,
         "mean_interval_width_pct": 25.0, "max_mean_interval_width_pct": 40,
         "measured_at": "2026-12-25T00:00:00+08:00", "status": "active",
         "recorded_by": "liudi-seat", "verified_by": "deeprhys-chair",
         "recorded_at": f"2026-12-25T00:0{i}:00+08:00",
         "retired_reason": None, "contains_answer_key": False,
         "contains_sealed_content": False}
    e.update(kw)
    return e

def reg(records=None, **kw):
    if records is None:
        records = [rec(i + 1, l) for i, l in enumerate(LAYERS)]
    counts = {"total": len(records),
              "active": sum(1 for r in records if r.get("status") == "active"),
              "retired": sum(1 for r in records if r.get("status") == "retired"),
              "proposed": sum(1 for r in records if r.get("status") == "proposed"),
              "uncovered": 0, "under_rate": 0, "unresolved": 0, "incomplete": 0}
    r = {"set_id": "junshi-blind-v2",
         "registry_id": "junshi-blind-v2-uncertainty-1",
         "declared_at": "2026-12-25T01:00:00+08:00",
         "declared_by": "deeprhys-chair", "records": records,
         "declared_counts": counts, "registry_hash": "",
         "true_number": "0/31", "price": None, "synthetic": False,
         "flips_true_number": False, "lights_lit": 0}
    r.update(kw)
    r["registry_hash"] = registry_digest(r)
    return r

def fix(r):
    r["registry_hash"] = registry_digest(r)
    return r

def base():
    return [rec(i + 1, l) for i, l in enumerate(LAYERS)]

class UncertaintyTest(unittest.TestCase):
    def test_valid_four_layers(self):
        out = check_registry(reg())
        self.assertEqual(out["status"], "valid", out)
        self.assertEqual(out["true_number"], "0/31")
        self.assertFalse(out["flips_true_number"])
        self.assertEqual(out["lights_lit"], 0)
        self.assertIsNone(out["price"])

    def test_empty_pending_no_record(self):
        r = reg([]); r["declared_counts"]["uncovered"] = 4
        out = check_registry(fix(r))
        self.assertEqual(out["status"], "pending")
        self.assertTrue(any("no_uncertainty_record" in e for e in out["errors"]))
        self.assertEqual(sorted(out["uncovered_layers"]), sorted(LAYERS))

    def test_coverage_mismatch_invalid(self):
        rs = base(); rs[0]["declared_coverage_pct"] = 50.0
        self.assertEqual(check_registry(reg(rs))["status"], "invalid")

    def test_wide_mismatch_invalid(self):
        rs = base(); rs[1]["declared_wide_pct"] = 0.0
        self.assertEqual(check_registry(reg(rs))["status"], "invalid")

    def test_covered_exceeds_total_invalid(self):
        rs = base(); rs[0].update(interval_covered=101, declared_coverage_pct=101.0)
        self.assertEqual(check_registry(reg(rs))["status"], "invalid")

    def test_wide_exceeds_total_invalid(self):
        rs = base(); rs[0].update(wide_intervals=101, declared_wide_pct=101.0)
        self.assertEqual(check_registry(reg(rs))["status"], "invalid")

    def test_bool_counts_invalid(self):
        rs = base(); rs[0]["total_forecasts"] = True
        self.assertEqual(check_registry(reg(rs))["status"], "invalid")

    def test_small_sample_under_rate(self):
        rs = base()
        rs[0].update(total_forecasts=40, interval_covered=36,
                     declared_coverage_pct=90.0, wide_intervals=4,
                     declared_wide_pct=10.0)
        r = reg(rs); r["declared_counts"].update(uncovered=1, under_rate=1)
        out = check_registry(fix(r))
        self.assertEqual(out["status"], "pending", out)
        self.assertEqual(out["under_rate_ids"], ["junshi-uncertainty-1"])
        self.assertEqual(out["uncovered_layers"], ["personal"])

    def test_coverage_below_nominal_gap_under_rate(self):
        rs = base(); rs[2].update(interval_covered=80, declared_coverage_pct=80.0)
        r = reg(rs); r["declared_counts"].update(uncovered=1, under_rate=1)
        out = check_registry(fix(r))
        self.assertEqual(out["under_rate_ids"], ["junshi-uncertainty-3"])

    def test_coverage_exactly_at_gap_floor_passes(self):
        rs = base()
        for e in rs:
            e.update(interval_covered=85, declared_coverage_pct=85.0)
        self.assertEqual(check_registry(reg(rs))["status"], "valid")

    def test_wide_share_over_unresolved(self):
        rs = base(); rs[1].update(wide_intervals=30, declared_wide_pct=30.0)
        r = reg(rs); r["declared_counts"].update(uncovered=1, unresolved=1)
        out = check_registry(fix(r))
        self.assertEqual(out["unresolved_ids"], ["junshi-uncertainty-2"])

    def test_mean_width_over_unresolved(self):
        rs = base(); rs[3]["mean_interval_width_pct"] = 55.0
        r = reg(rs); r["declared_counts"].update(uncovered=1, unresolved=1)
        out = check_registry(fix(r))
        self.assertEqual(out["unresolved_ids"], ["junshi-uncertainty-4"])

    def test_nominal_out_of_range_invalid(self):
        rs = base(); rs[0]["nominal_coverage_pct"] = 100
        self.assertEqual(check_registry(reg(rs))["status"], "invalid")

    def test_gap_too_loose_invalid(self):
        rs = base(); rs[0]["max_coverage_gap_pct"] = 30
        self.assertEqual(check_registry(reg(rs))["status"], "invalid")

    def test_min_forecasts_too_low_invalid(self):
        rs = base(); rs[0]["min_forecasts"] = 5
        self.assertEqual(check_registry(reg(rs))["status"], "invalid")

    def test_duplicate_active_layer_invalid(self):
        rs = base(); rs[1]["layer"] = "personal"
        self.assertEqual(check_registry(reg(rs))["status"], "invalid")

    def test_duplicate_hash_invalid(self):
        rs = base(); rs[1]["uncertainty_hash"] = rs[0]["uncertainty_hash"]
        self.assertEqual(check_registry(reg(rs))["status"], "invalid")

    def test_self_verify_invalid(self):
        rs = base(); rs[0]["verified_by"] = "liudi-seat"
        self.assertEqual(check_registry(reg(rs))["status"], "invalid")

    def test_placeholder_subject_invalid(self):
        rs = base(); rs[0]["subject_ref"] = "todo"
        self.assertEqual(check_registry(reg(rs))["status"], "invalid")

    def test_proposed_incomplete_pending(self):
        rs = base()
        rs[3].update(status="proposed", verified_by=None)
        r = reg(rs); r["declared_counts"].update(uncovered=1, incomplete=1)
        out = check_registry(fix(r))
        self.assertEqual(out["status"], "pending", out)
        self.assertEqual(out["incomplete_ids"], ["junshi-uncertainty-4"])

    def test_measured_after_recorded_invalid(self):
        rs = base(); rs[0]["measured_at"] = "2026-12-25T00:30:00+08:00"
        self.assertEqual(check_registry(reg(rs))["status"], "invalid")

    def test_synthetic_price_flip_lights_invalid(self):
        for kw in ({"synthetic": True}, {"price": 1},
                   {"flips_true_number": True}, {"lights_lit": 1},
                   {"true_number": "1/31"}):
            self.assertEqual(check_registry(reg(**kw))["status"], "invalid", kw)

    def test_credential_field_rejected_not_echoed(self):
        r = reg(); r["records"][0]["api_key"] = "SHOULD_NOT_ECHO"
        out = check_registry(fix(r))
        self.assertEqual(out["status"], "invalid")
        self.assertNotIn("SHOULD_NOT_ECHO", str(out))

    def test_sealed_flags_invalid(self):
        rs = base(); rs[0]["contains_answer_key"] = True
        self.assertEqual(check_registry(reg(rs))["status"], "invalid")

    def test_declared_counts_mismatch_invalid(self):
        r = reg(); r["declared_counts"]["active"] = 3
        self.assertEqual(check_registry(fix(r))["status"], "invalid")

    def test_registry_hash_mismatch_invalid(self):
        r = reg(); r["registry_hash"] = "0" * 64
        self.assertEqual(check_registry(r)["status"], "invalid")

    def test_no_network_imports_and_main_no_arg(self):
        src = pathlib.Path(__file__).with_name(
            "junshi_uncertainty_check.py").read_text()
        for bad in ("urllib", "requests", "socket", "subprocess"):
            self.assertNotIn(bad, src)
        self.assertEqual(main([]), 1)

if __name__ == "__main__":
    unittest.main()
