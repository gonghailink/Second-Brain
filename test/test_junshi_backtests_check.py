import copy, hashlib, json, subprocess, sys, tempfile, unittest
from pathlib import Path
import junshi_backtests_check as m

LAYERS = sorted(m.LAYERS)

def rec(i, layer, **kw):
    r = {"backtest_id": f"junshi-backtest-{i}", "layer": layer,
         "subject_ref": f"layer {layer} backtest out of sample register",
         "backtest_hash": hashlib.sha256(f"bt-{i}".encode()).hexdigest(),
         "total_cases": 200, "out_of_sample_cases": 100, "hit_cases": 70,
         "declared_oos_pct": 50.0, "declared_hit_pct": 70.0,
         "min_oos_pct": 30, "min_cases": 50,
         "lookahead_cases": 0, "window_days": 365,
         "backtest_at": "2026-12-25T00:00:00+08:00", "status": "active",
         "recorded_by": "liudi-seat", "verified_by": "sentinel",
         "recorded_at": "2026-12-25T00:10:00+08:00", "retired_reason": None,
         "contains_answer_key": False, "contains_sealed_content": False}
    r.update(kw)
    return r

def reg(records, counts=None, **kw):
    if counts is None:
        counts = {"total": len(records), "active": 0, "retired": 0, "proposed": 0,
                  "uncovered": 0, "under_rate": 0, "unresolved": 0, "incomplete": 0}
        covered = set()
        for r in records:
            if r["status"] in counts:
                counts[r["status"]] += 1
            if r["status"] == "active":
                oos = r["out_of_sample_cases"] * 100.0 / r["total_cases"] if r["total_cases"] else 0
                under = oos < r["min_oos_pct"] or r["total_cases"] < r["min_cases"]
                un = r["lookahead_cases"] > 0
                if under:
                    counts["under_rate"] += 1
                if un:
                    counts["unresolved"] += 1
                if not under and not un:
                    covered.add(r["layer"])
        counts["uncovered"] = len(m.LAYERS - covered)
    g = {"set_id": "junshi-blind-v2", "registry_id": "junshi-blind-v2-backtests-1",
         "declared_at": "2026-12-25T01:00:00+08:00", "declared_by": "deeprhys-chair",
         "records": records, "declared_counts": counts, "registry_hash": "",
         "true_number": "0/31", "price": None, "synthetic": False,
         "flips_true_number": False, "lights_lit": 0}
    g.update(kw)
    g["registry_hash"] = m.registry_digest(g)
    return g

def full(**kw):
    return reg([rec(i + 1, g, **kw) for i, g in enumerate(LAYERS)])

class T(unittest.TestCase):
    def test_valid_full(self):
        r = m.check_registry(full())
        self.assertEqual(r["status"], "valid", r)
        self.assertEqual(r["true_number"], "0/31")
        self.assertFalse(r["flips_true_number"])
        self.assertEqual(r["lights_lit"], 0)
        self.assertIsNone(r["price"])
        self.assertEqual(r["uncovered_layers"], [])

    def test_empty_pending(self):
        r = m.check_registry(reg([]))
        self.assertEqual(r["status"], "pending")
        self.assertIn("no_backtest_record", r["errors"])
        self.assertEqual(len(r["uncovered_layers"]), 4)

    def test_oos_pct_mismatch(self):
        r = m.check_registry(full(declared_oos_pct=99.0))
        self.assertEqual(r["status"], "invalid")
        self.assertTrue(any("declared_oos_pct mismatch derived 50.0" in e for e in r["errors"]))

    def test_hit_pct_mismatch(self):
        r = m.check_registry(full(declared_hit_pct=99.0))
        self.assertEqual(r["status"], "invalid")
        self.assertTrue(any("declared_hit_pct mismatch derived 70.0" in e for e in r["errors"]))

    def test_under_oos_pending(self):
        recs = [rec(i + 1, g) for i, g in enumerate(LAYERS)]
        recs[0].update(out_of_sample_cases=40, hit_cases=28,
                       declared_oos_pct=20.0, declared_hit_pct=70.0)
        r = m.check_registry(reg(recs))
        self.assertEqual(r["status"], "pending", r)
        self.assertEqual(r["under_rate_ids"], ["junshi-backtest-1"])
        self.assertIn(recs[0]["layer"], r["uncovered_layers"])

    def test_exact_min_oos_covers(self):
        r = m.check_registry(full(out_of_sample_cases=60, hit_cases=42,
                                  declared_oos_pct=30.0, declared_hit_pct=70.0))
        self.assertEqual(r["status"], "valid", r)

    def test_small_sample_under(self):
        recs = [rec(i + 1, g) for i, g in enumerate(LAYERS)]
        recs[0].update(total_cases=40, out_of_sample_cases=40, hit_cases=40,
                       declared_oos_pct=100.0, declared_hit_pct=100.0)
        r = m.check_registry(reg(recs))
        self.assertEqual(r["status"], "pending", r)
        self.assertEqual(r["under_rate_ids"], ["junshi-backtest-1"])

    def test_lookahead_unresolved(self):
        recs = [rec(i + 1, g) for i, g in enumerate(LAYERS)]
        recs[1].update(lookahead_cases=3)
        r = m.check_registry(reg(recs))
        self.assertEqual(r["status"], "pending", r)
        self.assertEqual(r["unresolved_ids"], ["junshi-backtest-2"])
        self.assertIn(recs[1]["layer"], r["uncovered_layers"])

    def test_lookahead_exceeds_total_invalid(self):
        r = m.check_registry(full(lookahead_cases=201))
        self.assertEqual(r["status"], "invalid")
        self.assertTrue(any("lookahead_cases exceeds" in e for e in r["errors"]))

    def test_hit_exceeds_oos_invalid(self):
        r = m.check_registry(full(hit_cases=101, declared_hit_pct=100.0))
        self.assertEqual(r["status"], "invalid")
        self.assertTrue(any("hit_cases exceeds" in e for e in r["errors"]))

    def test_oos_exceeds_total_invalid(self):
        r = m.check_registry(full(out_of_sample_cases=201, declared_oos_pct=100.0))
        self.assertEqual(r["status"], "invalid")
        self.assertTrue(any("out_of_sample_cases exceeds" in e for e in r["errors"]))

    def test_zero_oos_hit_pct_zero_under(self):
        recs = [rec(i + 1, g) for i, g in enumerate(LAYERS)]
        recs[0].update(out_of_sample_cases=0, hit_cases=0,
                       declared_oos_pct=0.0, declared_hit_pct=0.0)
        r = m.check_registry(reg(recs))
        self.assertEqual(r["status"], "pending", r)
        self.assertEqual(r["under_rate_ids"], ["junshi-backtest-1"])

    def test_min_oos_too_loose_invalid(self):
        r = m.check_registry(full(min_oos_pct=10))
        self.assertEqual(r["status"], "invalid")

    def test_min_cases_too_loose_invalid(self):
        r = m.check_registry(full(min_cases=5))
        self.assertEqual(r["status"], "invalid")

    def test_window_days_bounds(self):
        self.assertEqual(m.check_registry(full(window_days=29))["status"], "invalid")
        self.assertEqual(m.check_registry(full(window_days=30))["status"], "valid")

    def test_missing_layer_uncovered(self):
        r = m.check_registry(reg([rec(i + 1, g) for i, g in enumerate(LAYERS[:3])]))
        self.assertEqual(r["status"], "pending")
        self.assertEqual(r["uncovered_layers"], [LAYERS[3]])

    def test_duplicate_layer_active_invalid(self):
        recs = [rec(i + 1, g) for i, g in enumerate(LAYERS)]
        recs.append(rec(9, LAYERS[0]))
        r = m.check_registry(reg(recs))
        self.assertEqual(r["status"], "invalid")
        self.assertTrue(any("already has active" in e for e in r["errors"]))

    def test_duplicate_hash_invalid(self):
        recs = [rec(i + 1, g) for i, g in enumerate(LAYERS)]
        recs[1]["backtest_hash"] = recs[0]["backtest_hash"]
        r = m.check_registry(reg(recs))
        self.assertEqual(r["status"], "invalid")

    def test_self_verified_invalid(self):
        r = m.check_registry(full(verified_by="liudi-seat"))
        self.assertEqual(r["status"], "invalid")
        self.assertTrue(any("self-verified" in e for e in r["errors"]))

    def test_pipeline_recorder_invalid(self):
        r = m.check_registry(full(recorded_by="pipeline"))
        self.assertEqual(r["status"], "invalid")

    def test_proposed_pending(self):
        recs = [rec(i + 1, g) for i, g in enumerate(LAYERS)]
        recs[0].update(status="proposed", verified_by=None)
        r = m.check_registry(reg(recs))
        self.assertEqual(r["status"], "pending", r)

    def test_retired_needs_reason(self):
        recs = [rec(i + 1, g) for i, g in enumerate(LAYERS)]
        recs.append(rec(9, LAYERS[0], status="retired", verified_by=None))
        r = m.check_registry(reg(recs))
        self.assertEqual(r["status"], "invalid")

    def test_placeholder_subject_invalid(self):
        r = m.check_registry(full(subject_ref="todo"))
        self.assertEqual(r["status"], "invalid")

    def test_bool_not_int(self):
        r = m.check_registry(full(total_cases=True))
        self.assertEqual(r["status"], "invalid")

    def test_credential_field_rejected_no_echo(self):
        g = full()
        g["records"][0]["api_key"] = "should-not-echo"
        g["registry_hash"] = m.registry_digest(g)
        r = m.check_registry(g)
        self.assertEqual(r["status"], "invalid")
        self.assertNotIn("should-not-echo", json.dumps(r))

    def test_synthetic_price_flips_lights_invalid(self):
        for kw in ({"synthetic": True}, {"price": 1},
                   {"flips_true_number": True}, {"lights_lit": 1},
                   {"true_number": "1/31"}):
            self.assertEqual(m.check_registry(full(**kw))["status"], "invalid", kw)

    def test_counts_mismatch_invalid(self):
        g = full()
        g["declared_counts"]["active"] = 99
        g["registry_hash"] = m.registry_digest(g)
        self.assertEqual(m.check_registry(g)["status"], "invalid")

    def test_hash_mismatch_invalid(self):
        g = full()
        g["records"][0]["hit_cases"] = 71
        self.assertEqual(m.check_registry(g)["status"], "invalid")

    def test_backtest_after_recorded_invalid(self):
        r = m.check_registry(full(backtest_at="2026-12-25T00:20:00+08:00"))
        self.assertEqual(r["status"], "invalid")

    def test_answer_key_sealed_invalid(self):
        self.assertEqual(m.check_registry(full(contains_answer_key=True))["status"], "invalid")
        self.assertEqual(m.check_registry(full(contains_sealed_content=True))["status"], "invalid")

    def test_cli_dry_run_and_file(self):
        here = Path(__file__).parent
        p = subprocess.run([sys.executable, str(here / "junshi_backtests_check.py")],
                           capture_output=True, text=True)
        self.assertEqual(p.returncode, 1)
        self.assertIn("HOLD_NOT_RECORDED", p.stdout)
        self.assertIn('"lights_lit": 0', p.stdout)
        with tempfile.TemporaryDirectory() as d:
            f = Path(d) / "reg.json"
            f.write_text(json.dumps(full()))
            p = subprocess.run([sys.executable, str(here / "junshi_backtests_check.py"), str(f)],
                               capture_output=True, text=True)
            self.assertEqual(p.returncode, 0, p.stdout + p.stderr)
            f.write_text("{bad")
            p = subprocess.run([sys.executable, str(here / "junshi_backtests_check.py"), str(f)],
                               capture_output=True, text=True)
            self.assertEqual(p.returncode, 2)

    def test_no_network_imports(self):
        src = (Path(__file__).parent / "junshi_backtests_check.py").read_text()
        for bad in ("urllib", "requests", "socket", "subprocess"):
            self.assertNotIn(bad, src)

if __name__ == "__main__":
    unittest.main()
