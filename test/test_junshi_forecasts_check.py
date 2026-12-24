import copy, hashlib, json, subprocess, sys, tempfile, unittest
from pathlib import Path
import junshi_forecasts_check as m

LAYERS = sorted(m.LAYERS)

def rec(i, layer, **kw):
    r = {"forecast_id": f"junshi-forecast-{i}", "layer": layer,
         "subject_ref": f"layer {layer} forecast due reconciliation",
         "forecast_hash": hashlib.sha256(f"fc-{i}".encode()).hexdigest(),
         "total_forecasts": 200, "resolved_forecasts": 100, "hit_forecasts": 70,
         "declared_hit_pct": 70.0, "min_hit_pct": 60, "min_resolved": 50,
         "overdue_unresolved": 0, "horizon_days": 90,
         "forecast_at": "2026-12-25T00:00:00+08:00", "status": "active",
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
                rate = r["hit_forecasts"] * 100.0 / r["resolved_forecasts"] if r["resolved_forecasts"] else 0
                under = rate < r["min_hit_pct"] or r["resolved_forecasts"] < r["min_resolved"]
                un = r["overdue_unresolved"] > 0
                if under:
                    counts["under_rate"] += 1
                if un:
                    counts["unresolved"] += 1
                if not under and not un:
                    covered.add(r["layer"])
        counts["uncovered"] = len(m.LAYERS - covered)
    g = {"set_id": "junshi-blind-v2", "registry_id": "junshi-blind-v2-forecasts-1",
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
        self.assertIn("no_forecast_record", r["errors"])
        self.assertEqual(len(r["uncovered_layers"]), 4)

    def test_hit_pct_mismatch(self):
        r = m.check_registry(full(declared_hit_pct=99.0))
        self.assertEqual(r["status"], "invalid")
        self.assertTrue(any("mismatch derived 70.0" in e for e in r["errors"]))

    def test_under_hit_rate_pending(self):
        recs = [rec(i + 1, g) for i, g in enumerate(LAYERS)]
        recs[0].update(hit_forecasts=40, declared_hit_pct=40.0)
        r = m.check_registry(reg(recs))
        self.assertEqual(r["status"], "pending", r)
        self.assertEqual(r["under_rate_ids"], ["junshi-forecast-1"])
        self.assertIn(recs[0]["layer"], r["uncovered_layers"])

    def test_small_sample_under_even_if_perfect(self):
        recs = [rec(i + 1, g) for i, g in enumerate(LAYERS)]
        recs[0].update(resolved_forecasts=10, hit_forecasts=10, declared_hit_pct=100.0)
        r = m.check_registry(reg(recs))
        self.assertEqual(r["status"], "pending", r)
        self.assertEqual(r["under_rate_ids"], ["junshi-forecast-1"])

    def test_at_floors_covers(self):
        r = m.check_registry(full(resolved_forecasts=50, hit_forecasts=30,
                                  declared_hit_pct=60.0))
        self.assertEqual(r["status"], "valid", r)

    def test_overdue_unresolved_blocks(self):
        recs = [rec(i + 1, g) for i, g in enumerate(LAYERS)]
        recs[1].update(overdue_unresolved=3)
        r = m.check_registry(reg(recs))
        self.assertEqual(r["status"], "pending", r)
        self.assertEqual(r["unresolved_ids"], ["junshi-forecast-2"])

    def test_hit_exceeds_resolved(self):
        r = m.check_registry(full(hit_forecasts=101, declared_hit_pct=100.0))
        self.assertEqual(r["status"], "invalid")
        self.assertTrue(any("hit_forecasts exceeds" in e for e in r["errors"]))

    def test_resolved_exceeds_total(self):
        r = m.check_registry(full(resolved_forecasts=201, hit_forecasts=70,
                                  declared_hit_pct=34.8259))
        self.assertEqual(r["status"], "invalid")
        self.assertTrue(any("resolved_forecasts exceeds" in e for e in r["errors"]))

    def test_overdue_exceeds_unresolved(self):
        r = m.check_registry(full(overdue_unresolved=101))
        self.assertEqual(r["status"], "invalid")
        self.assertTrue(any("overdue_unresolved exceeds" in e for e in r["errors"]))

    def test_bool_counts_rejected(self):
        r = m.check_registry(full(total_forecasts=True))
        self.assertEqual(r["status"], "invalid")

    def test_min_resolved_floor(self):
        r = m.check_registry(full(min_resolved=5))
        self.assertEqual(r["status"], "invalid")
        self.assertTrue(any("min_resolved" in e for e in r["errors"]))

    def test_min_hit_floor(self):
        r = m.check_registry(full(min_hit_pct=10))
        self.assertEqual(r["status"], "invalid")

    def test_horizon_bounds(self):
        for bad in (0, 3651):
            r = m.check_registry(full(horizon_days=bad))
            self.assertEqual(r["status"], "invalid", bad)

    def test_unknown_layer(self):
        recs = [rec(i + 1, g) for i, g in enumerate(LAYERS)]
        recs[0]["layer"] = "galaxy"
        counts = {"total": 4, "active": 4, "retired": 0, "proposed": 0,
                  "uncovered": 1, "under_rate": 0, "unresolved": 0, "incomplete": 0}
        r = m.check_registry(reg(recs, counts=counts))
        self.assertEqual(r["status"], "invalid")
        self.assertTrue(any("unknown layer" in e for e in r["errors"]))

    def test_duplicate_layer_active(self):
        recs = [rec(i + 1, g) for i, g in enumerate(LAYERS)]
        recs.append(rec(9, LAYERS[0]))
        counts = {"total": 5, "active": 5, "retired": 0, "proposed": 0,
                  "uncovered": 0, "under_rate": 0, "unresolved": 0, "incomplete": 0}
        r = m.check_registry(reg(recs, counts=counts))
        self.assertEqual(r["status"], "invalid")
        self.assertTrue(any("already has active" in e for e in r["errors"]))

    def test_self_verified_forbidden(self):
        r = m.check_registry(full(verified_by="liudi-seat"))
        self.assertEqual(r["status"], "invalid")
        self.assertTrue(any("self-verified" in e for e in r["errors"]))

    def test_answer_key_rejected(self):
        r = m.check_registry(full(contains_answer_key=True))
        self.assertEqual(r["status"], "invalid")

    def test_credential_field_rejected_no_echo(self):
        g = full()
        g["records"][0]["api_key"] = "should-not-echo"
        g["registry_hash"] = m.registry_digest(g)
        r = m.check_registry(g)
        self.assertEqual(r["status"], "invalid")
        self.assertNotIn("should-not-echo", json.dumps(r))

    def test_true_number_price_flips_lights(self):
        for kw in ({"true_number": "31/31"}, {"price": 9},
                   {"flips_true_number": True}, {"lights_lit": 4},
                   {"synthetic": True}):
            r = m.check_registry(full(**kw) if False else reg(
                [rec(i + 1, g) for i, g in enumerate(LAYERS)], **kw))
            self.assertEqual(r["status"], "invalid", kw)
            self.assertEqual(r["true_number"], "0/31")
            self.assertFalse(r["flips_true_number"])

    def test_counts_mismatch(self):
        g = full()
        g["declared_counts"]["uncovered"] = 9
        g["registry_hash"] = m.registry_digest(g)
        r = m.check_registry(g)
        self.assertEqual(r["status"], "invalid")
        self.assertTrue(any("declared_counts.uncovered" in e for e in r["errors"]))

    def test_hash_tamper(self):
        g = full()
        g["records"][0]["hit_forecasts"] = 99
        r = m.check_registry(g)
        self.assertEqual(r["status"], "invalid")
        self.assertTrue(any("registry_hash" in e for e in r["errors"]))

    def test_forecast_after_recorded(self):
        r = m.check_registry(full(forecast_at="2026-12-25T00:20:00+08:00"))
        self.assertEqual(r["status"], "invalid")

    def test_proposed_pending(self):
        recs = [rec(i + 1, g) for i, g in enumerate(LAYERS)]
        recs[0].update(status="proposed", verified_by=None)
        r = m.check_registry(reg(recs))
        self.assertEqual(r["status"], "pending", r)

    def test_zero_resolved_declared_zero_under(self):
        recs = [rec(i + 1, g) for i, g in enumerate(LAYERS)]
        recs[0].update(resolved_forecasts=0, hit_forecasts=0, declared_hit_pct=0.0)
        r = m.check_registry(reg(recs))
        self.assertEqual(r["status"], "pending", r)
        self.assertIn("junshi-forecast-1", r["under_rate_ids"])

    def test_cli_dry_run_and_file(self):
        here = Path(__file__).parent
        p = subprocess.run([sys.executable, str(here / "junshi_forecasts_check.py")],
                           capture_output=True, text=True)
        self.assertEqual(p.returncode, 1)
        self.assertIn("HOLD_NOT_RECORDED", p.stdout)
        with tempfile.NamedTemporaryFile("w", suffix=".json", delete=False) as f:
            json.dump(full(), f)
            name = f.name
        p = subprocess.run([sys.executable, str(here / "junshi_forecasts_check.py"), name],
                           capture_output=True, text=True)
        self.assertEqual(p.returncode, 0, p.stdout + p.stderr)
        self.assertEqual(json.loads(p.stdout)["status"], "valid")
        p = subprocess.run([sys.executable, str(here / "junshi_forecasts_check.py"),
                            "/nonexistent/x.json"], capture_output=True, text=True)
        self.assertEqual(p.returncode, 2)

    def test_no_network_imports(self):
        src = (Path(__file__).parent / "junshi_forecasts_check.py").read_text()
        for bad in ("urllib", "requests", "socket", "subprocess"):
            self.assertNotIn(bad, src)

if __name__ == "__main__":
    unittest.main()
