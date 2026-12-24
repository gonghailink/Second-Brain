#!/usr/bin/env python3
import hashlib, pathlib, unittest
from junshi_anomalies_check import check_registry, main, registry_digest

LAYERS = ["personal", "company", "listed", "country"]

def rec(i, layer, **kw):
    e = {"anomalies_id": f"junshi-anomalies-{i}", "layer": layer,
         "subject_ref": f"anomalies-subject-{layer}-real",
         "anomalies_hash": hashlib.sha256(f"h-{i}".encode()).hexdigest(),
         "total_alerts": 100, "detected_true": 85,
         "declared_detectidet_pct": 85.0, "min_detectidet_pct": 80,
         "min_alerts": 50,
         "false_alarms": 10, "declared_false_alarm_pct": 10.0, "max_false_alarm_pct": 20,
         "window_days": 90, "mean_lag_days": 10.0, "max_mean_lag_days": 30,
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
         "registry_id": "junshi-blind-v2-anomalies-1",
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

class AnomaliesTest(unittest.TestCase):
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
        self.assertTrue(any("no_anomalies_record" in e for e in out["errors"]))
        self.assertEqual(sorted(out["uncovered_layers"]), sorted(LAYERS))

    def test_detected_true_mismatch_invalid(self):
        rs = base(); rs[0]["declared_detectidet_pct"] = 50.0
        self.assertEqual(check_registry(reg(rs))["status"], "invalid")

    def test_fa_mismatch_invalid(self):
        rs = base(); rs[1]["declared_false_alarm_pct"] = 0.0
        self.assertEqual(check_registry(reg(rs))["status"], "invalid")

    def test_on_exceeds_total_invalid(self):
        rs = base(); rs[0].update(detected_true=101, declared_detectidet_pct=101.0)
        self.assertEqual(check_registry(reg(rs))["status"], "invalid")

    def test_fa_exceeds_total_invalid(self):
        rs = base(); rs[0].update(false_alarms=101, declared_false_alarm_pct=101.0)
        self.assertEqual(check_registry(reg(rs))["status"], "invalid")

    def test_on_plus_fa_exceeds_invalid(self):
        rs = base(); rs[0].update(detected_true=95, declared_detectidet_pct=95.0,
                                  false_alarms=10, declared_false_alarm_pct=10.0)
        self.assertEqual(check_registry(reg(rs))["status"], "invalid")

    def test_bool_count_invalid(self):
        rs = base(); rs[0]["total_alerts"] = True
        self.assertEqual(check_registry(reg(rs))["status"], "invalid")

    def test_small_sample_under_rate(self):
        rs = base(); rs[0].update(total_alerts=40, detected_true=34,
                                  declared_detectidet_pct=85.0,
                                  false_alarms=4, declared_false_alarm_pct=10.0)
        r = reg(rs); r["declared_counts"].update(uncovered=1, under_rate=1)
        out = check_registry(fix(r))
        self.assertEqual(out["status"], "pending", out)
        self.assertIn("personal", out["uncovered_layers"])

    def test_low_on_rate_under_rate(self):
        rs = base(); rs[2].update(detected_true=70, declared_detectidet_pct=70.0,
                                  false_alarms=10, declared_false_alarm_pct=10.0)
        r = reg(rs); r["declared_counts"].update(uncovered=1, under_rate=1)
        out = check_registry(fix(r))
        self.assertEqual(out["status"], "pending", out)
        self.assertIn("listed", out["uncovered_layers"])

    def test_exact_floor_passes(self):
        rs = base()
        for e in rs:
            e.update(detected_true=80, declared_detectidet_pct=80.0)
        self.assertEqual(check_registry(reg(rs))["status"], "valid")

    def test_fa_over_max_unresolved(self):
        rs = base(); rs[1].update(detected_true=70, declared_detectidet_pct=70.0,
                                  min_detectidet_pct=50,
                                  false_alarms=25, declared_false_alarm_pct=25.0)
        r = reg(rs); r["declared_counts"].update(uncovered=1, unresolved=1)
        out = check_registry(fix(r))
        self.assertEqual(out["status"], "pending", out)
        self.assertIn("company", out["uncovered_layers"])

    def test_lag_too_long_unresolved(self):
        rs = base(); rs[3]["mean_lag_days"] = 45.0
        r = reg(rs); r["declared_counts"].update(uncovered=1, unresolved=1)
        out = check_registry(fix(r))
        self.assertEqual(out["status"], "pending", out)
        self.assertIn("country", out["uncovered_layers"])

    def test_lag_exceeds_horizon_invalid(self):
        rs = base(); rs[0]["mean_lag_days"] = 91.0
        self.assertEqual(check_registry(reg(rs))["status"], "invalid")

    def test_window_days_range_invalid(self):
        rs = base(); rs[0]["window_days"] = 0
        self.assertEqual(check_registry(reg(rs))["status"], "invalid")

    def test_min_on_floor_too_low_invalid(self):
        rs = base(); rs[0]["min_detectidet_pct"] = 40
        self.assertEqual(check_registry(reg(rs))["status"], "invalid")

    def test_duplicate_active_layer_invalid(self):
        rs = base(); rs[1]["layer"] = "personal"
        self.assertEqual(check_registry(reg(rs))["status"], "invalid")

    def test_duplicate_hash_invalid(self):
        rs = base(); rs[1]["anomalies_hash"] = rs[0]["anomalies_hash"]
        self.assertEqual(check_registry(reg(rs))["status"], "invalid")

    def test_self_verify_invalid(self):
        rs = base(); rs[0]["verified_by"] = "liudi-seat"
        self.assertEqual(check_registry(reg(rs))["status"], "invalid")

    def test_placeholder_subject_invalid(self):
        rs = base(); rs[0]["subject_ref"] = "todo"
        self.assertEqual(check_registry(reg(rs))["status"], "invalid")

    def test_proposed_pending_incomplete(self):
        rs = base(); rs[0].update(status="proposed", verified_by=None)
        r = reg(rs); r["declared_counts"].update(uncovered=1, incomplete=1)
        out = check_registry(fix(r))
        self.assertEqual(out["status"], "pending", out)

    def test_missing_layer_uncovered(self):
        rs = base()[:3]
        r = reg(rs); r["declared_counts"]["uncovered"] = 1
        out = check_registry(fix(r))
        self.assertEqual(out["status"], "pending", out)
        self.assertEqual(out["uncovered_layers"], ["country"])

    def test_synthetic_invalid(self):
        self.assertEqual(check_registry(reg(synthetic=True))["status"], "invalid")

    def test_price_non_null_invalid(self):
        self.assertEqual(check_registry(reg(price=1))["status"], "invalid")

    def test_flips_true_invalid(self):
        self.assertEqual(check_registry(reg(flips_true_number=True))["status"], "invalid")

    def test_lights_nonzero_invalid(self):
        self.assertEqual(check_registry(reg(lights_lit=1))["status"], "invalid")

    def test_true_number_wrong_invalid(self):
        self.assertEqual(check_registry(reg(true_number="1/31"))["status"], "invalid")

    def test_credential_field_rejected(self):
        r = reg(); r["records"][0]["api_key"] = "x"
        out = check_registry(fix(r))
        self.assertEqual(out["status"], "invalid")
        self.assertTrue(any("credential" in e for e in out["errors"]))

    def test_sealed_flag_invalid(self):
        rs = base(); rs[0]["contains_answer_key"] = True
        self.assertEqual(check_registry(reg(rs))["status"], "invalid")

    def test_counts_mismatch_invalid(self):
        r = reg(); r["declared_counts"]["active"] = 3
        self.assertEqual(check_registry(fix(r))["status"], "invalid")

    def test_hash_mismatch_invalid(self):
        r = reg(); r["registry_hash"] = "0" * 64
        self.assertEqual(check_registry(r)["status"], "invalid")

    def test_measured_after_recorded_invalid(self):
        rs = base(); rs[0]["measured_at"] = "2026-12-25T00:30:00+08:00"
        self.assertEqual(check_registry(reg(rs))["status"], "invalid")

    def test_main_no_args_hold(self):
        self.assertEqual(main([]), 1)

    def test_no_network_imports(self):
        src = pathlib.Path(__file__).with_name("junshi_anomalies_check.py").read_text()
        for bad in ("urllib", "requests", "socket", "subprocess"):
            self.assertNotIn(bad, src)

if __name__ == "__main__":
    unittest.main()
