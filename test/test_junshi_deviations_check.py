import copy, hashlib, json, subprocess, sys, tempfile, unittest
from pathlib import Path
import junshi_deviations_check as m

GATES = sorted(m.GATES)

def rec(i, gate, **kw):
    r = {"deviation_id": f"junshi-deviation-{i}", "gate": gate,
         "subject_ref": f"gate {gate} protocol deviation",
         "deviation_hash": hashlib.sha256(f"out-{i}".encode()).hexdigest(),
         "total_steps": 200, "deviated_steps": 10,
         "declared_deviation_rate_pct": 5.0, "max_deviation_rate_pct": 10,
         "unapproved_deviations": 0,
         "occurred_at": "2026-12-25T00:00:00+08:00", "status": "active",
         "recorded_by": "liudi-seat", "verified_by": "sentinel",
         "recorded_at": "2026-12-25T00:10:00+08:00", "retired_reason": None,
         "contains_answer_key": False, "contains_sealed_content": False}
    r.update(kw)
    return r

def reg(records, counts=None, **kw):
    if counts is None:
        counts = {"total": len(records), "active": 0, "retired": 0, "proposed": 0,
                  "uncovered": 0, "over_rate": 0, "unapproved": 0, "incomplete": 0}
        covered = set()
        for r in records:
            if r["status"] in counts:
                counts[r["status"]] += 1
            if r["status"] == "active":
                rate = r["deviated_steps"] * 100.0 / r["total_steps"] if r["total_steps"] else 0
                over = rate > r["max_deviation_rate_pct"]
                un = r["unapproved_deviations"] > 0
                if over:
                    counts["over_rate"] += 1
                if un:
                    counts["unapproved"] += 1
                if not over and not un:
                    covered.add(r["gate"])
        counts["uncovered"] = len(m.GATES - covered)
    g = {"set_id": "junshi-blind-v2", "registry_id": "junshi-blind-v2-deviations-1",
         "declared_at": "2026-12-25T01:00:00+08:00", "declared_by": "deeprhys-chair",
         "records": records, "declared_counts": counts, "registry_hash": "",
         "true_number": "0/31", "price": None, "synthetic": False,
         "flips_true_number": False, "lights_lit": 0}
    g.update(kw)
    g["registry_hash"] = m.registry_digest(g)
    return g

def full(**kw):
    return reg([rec(i + 1, g, **kw) for i, g in enumerate(GATES)])

class T(unittest.TestCase):
    def test_valid_full(self):
        r = m.check_registry(full())
        self.assertEqual(r["status"], "valid", r)
        self.assertEqual(r["true_number"], "0/31")
        self.assertFalse(r["flips_true_number"])
        self.assertEqual(r["lights_lit"], 0)
        self.assertIsNone(r["price"])

    def test_empty_pending(self):
        r = m.check_registry(reg([]))
        self.assertEqual(r["status"], "pending")
        self.assertIn("no_deviation_record", r["errors"])
        self.assertEqual(len(r["uncovered_gates"]), 8)

    def test_rate_mismatch(self):
        r = m.check_registry(full(declared_deviation_rate_pct=1.0))
        self.assertEqual(r["status"], "invalid")
        self.assertTrue(any("mismatch derived 5.0" in e for e in r["errors"]))

    def test_over_rate_pending_not_covered(self):
        recs = [rec(i + 1, g) for i, g in enumerate(GATES)]
        recs[0].update(deviated_steps=40, declared_deviation_rate_pct=20.0)
        r = m.check_registry(reg(recs))
        self.assertEqual(r["status"], "pending", r)
        self.assertEqual(r["over_rate_ids"], ["junshi-deviation-1"])
        self.assertIn(recs[0]["gate"], r["uncovered_gates"])

    def test_rate_at_cap_covers(self):
        r = m.check_registry(full(deviated_steps=20, declared_deviation_rate_pct=10.0))
        self.assertEqual(r["status"], "valid", r)

    def test_unapproved_pending_not_covered(self):
        recs = [rec(i + 1, g) for i, g in enumerate(GATES)]
        recs[1].update(unapproved_deviations=2)
        r = m.check_registry(reg(recs))
        self.assertEqual(r["status"], "pending", r)
        self.assertEqual(r["unapproved_ids"], ["junshi-deviation-2"])

    def test_deviated_exceeds_total(self):
        r = m.check_registry(full(deviated_steps=201, declared_deviation_rate_pct=100.0))
        self.assertEqual(r["status"], "invalid")
        self.assertTrue(any("exceeds total_steps" in e for e in r["errors"]))

    def test_unapproved_exceeds_deviated(self):
        r = m.check_registry(full(unapproved_deviations=11))
        self.assertEqual(r["status"], "invalid")
        self.assertTrue(any("exceeds deviated_steps" in e for e in r["errors"]))

    def test_bool_rejected(self):
        r = m.check_registry(full(total_steps=True))
        self.assertEqual(r["status"], "invalid")

    def test_cap_too_loose_rejected(self):
        r = m.check_registry(full(max_deviation_rate_pct=21))
        self.assertEqual(r["status"], "invalid")

    def test_zero_deviated_valid(self):
        r = m.check_registry(full(deviated_steps=0, declared_deviation_rate_pct=0.0))
        self.assertEqual(r["status"], "valid", r)

    def test_self_verified(self):
        r = m.check_registry(full(verified_by="liudi-seat"))
        self.assertEqual(r["status"], "invalid")
        self.assertTrue(any("self-verified" in e for e in r["errors"]))

    def test_pipeline_seat_rejected(self):
        r = m.check_registry(full(recorded_by="junshi-pipeline"))
        self.assertEqual(r["status"], "invalid")

    def test_duplicate_hash(self):
        recs = [rec(i + 1, g) for i, g in enumerate(GATES)]
        recs[1]["deviation_hash"] = recs[0]["deviation_hash"]
        r = m.check_registry(reg(recs))
        self.assertEqual(r["status"], "invalid")
        self.assertTrue(any("duplicates" in e for e in r["errors"]))

    def test_duplicate_gate_active(self):
        recs = [rec(i + 1, g) for i, g in enumerate(GATES)]
        recs.append(rec(99, GATES[0]))
        counts = {"total": 9, "active": 9, "retired": 0, "proposed": 0,
                  "uncovered": 0, "over_rate": 0, "unapproved": 0, "incomplete": 1}
        r = m.check_registry(reg(recs, counts))
        self.assertEqual(r["status"], "invalid")
        self.assertTrue(any("already has active" in e for e in r["errors"]))

    def test_missing_gate_uncovered(self):
        recs = [rec(i + 1, g) for i, g in enumerate(GATES[:-1])]
        r = m.check_registry(reg(recs))
        self.assertEqual(r["status"], "pending")
        self.assertEqual(r["uncovered_gates"], [GATES[-1]])

    def test_proposed_pending(self):
        recs = [rec(i + 1, g) for i, g in enumerate(GATES)]
        recs[0].update(status="proposed", verified_by=None)
        r = m.check_registry(reg(recs))
        self.assertEqual(r["status"], "pending", r)

    def test_retired_needs_reason(self):
        recs = [rec(i + 1, g) for i, g in enumerate(GATES)]
        recs.append(rec(50, GATES[0], status="retired", verified_by=None))
        counts = {"total": 9, "active": 8, "retired": 1, "proposed": 0,
                  "uncovered": 0, "over_rate": 0, "unapproved": 0, "incomplete": 0}
        r = m.check_registry(reg(recs, counts))
        self.assertEqual(r["status"], "invalid")
        self.assertTrue(any("retired needs" in e for e in r["errors"]))

    def test_observed_after_recorded(self):
        r = m.check_registry(full(occurred_at="2026-12-25T00:20:00+08:00"))
        self.assertEqual(r["status"], "invalid")

    def test_naive_time_rejected(self):
        r = m.check_registry(full(occurred_at="2026-12-25T00:00:00"))
        self.assertEqual(r["status"], "invalid")

    def test_counts_mismatch(self):
        g = full()
        g["declared_counts"]["active"] = 7
        g["registry_hash"] = m.registry_digest(g)
        r = m.check_registry(g)
        self.assertEqual(r["status"], "invalid")
        self.assertTrue(any("declared_counts.active" in e for e in r["errors"]))

    def test_hash_mismatch(self):
        g = full()
        g["registry_hash"] = "0" * 64
        r = m.check_registry(g)
        self.assertEqual(r["status"], "invalid")

    def test_synthetic_and_price_and_flips(self):
        for kw in ({"synthetic": True}, {"price": 15}, {"flips_true_number": True},
                   {"lights_lit": 1}, {"true_number": "1/31"}):
            r = m.check_registry(reg([rec(i + 1, g) for i, g in enumerate(GATES)], **kw))
            self.assertEqual(r["status"], "invalid", kw)
            self.assertFalse(r["flips_true_number"])
            self.assertEqual(r["true_number"], "0/31")

    def test_credential_rejected_no_echo(self):
        g = full()
        g["records"][0]["api_key"] = "should-not-echo"
        g["registry_hash"] = m.registry_digest(g)
        r = m.check_registry(g)
        self.assertEqual(r["status"], "invalid")
        self.assertNotIn("should-not-echo", json.dumps(r))

    def test_answer_key_flag(self):
        r = m.check_registry(full(contains_answer_key=True))
        self.assertEqual(r["status"], "invalid")

    def test_main_dry_run(self):
        p = subprocess.run([sys.executable, "-B", "junshi_deviations_check.py"],
                           capture_output=True, text=True,
                           cwd=str(Path(__file__).parent))
        self.assertEqual(p.returncode, 1)
        d = json.loads(p.stdout)
        self.assertEqual(d["status"], "HOLD_NOT_RECORDED")
        self.assertEqual(d["true_number"], "0/31")

    def test_main_file_valid_and_unreadable(self):
        with tempfile.TemporaryDirectory() as td:
            f = Path(td) / "r.json"
            f.write_text(json.dumps(full()))
            p = subprocess.run([sys.executable, "-B", "junshi_deviations_check.py", str(f)],
                               capture_output=True, text=True,
                               cwd=str(Path(__file__).parent))
            self.assertEqual(p.returncode, 0, p.stdout)
            f.write_text("{bad")
            p = subprocess.run([sys.executable, "-B", "junshi_deviations_check.py", str(f)],
                               capture_output=True, text=True,
                               cwd=str(Path(__file__).parent))
            self.assertEqual(p.returncode, 2)

    def test_no_network_calls(self):
        src = Path(__file__).with_name("junshi_deviations_check.py").read_text()
        for bad in ("urllib", "requests", "socket", "subprocess"):
            self.assertNotIn(bad, src)

if __name__ == "__main__":
    unittest.main()
