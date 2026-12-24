import copy, hashlib, json, subprocess, sys, tempfile, unittest
from pathlib import Path
import junshi_rotations_check as m

GATES = sorted(m.GATES)

def rec(i, gate, **kw):
    r = {"rotation_id": f"junshi-rotation-{i}", "gate": gate,
         "rotation_ref": f"gate {gate} duty rotation roster",
         "rotation_hash": hashlib.sha256(f"rot-{i}".encode()).hexdigest(),
         "total_shifts": 100, "covered_shifts": 90, "distinct_seats": 3,
         "declared_coverage_pct": 90.0, "min_coverage_pct": 80, "min_distinct_seats": 2,
         "longest_consecutive_shifts": 5, "max_consecutive_shifts": 7,
         "overdue_uncovered_shifts": 0, "rotation_at": "2026-12-25T00:00:00+08:00",
         "status": "active", "recorded_by": "liudi-seat", "verified_by": "sentinel",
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
                rate = r["covered_shifts"] * 100.0 / r["total_shifts"] if r["total_shifts"] else 0
                under = rate < r["min_coverage_pct"] or r["distinct_seats"] < r["min_distinct_seats"]
                un = r["overdue_uncovered_shifts"] > 0 or r["longest_consecutive_shifts"] > r["max_consecutive_shifts"]
                if under:
                    counts["under_rate"] += 1
                if un:
                    counts["unresolved"] += 1
                if not under and not un:
                    covered.add(r["gate"])
        counts["uncovered"] = len(m.GATES - covered)
    g = {"set_id": "junshi-blind-v2", "registry_id": "junshi-blind-v2-rotations-1",
         "declared_at": "2026-12-25T01:00:00+08:00", "declared_by": "deeprhys-chair",
         "records": records, "declared_counts": counts, "registry_hash": "",
         "true_number": "0/31", "price": None, "synthetic": False,
         "flips_true_number": False, "lights_lit": 0}
    g.update(kw)
    g["registry_hash"] = m.registry_digest(g)
    return g

def full(**kw):
    return reg([rec(i + 1, g, **kw) for i, g in enumerate(GATES)])

def one(**kw):
    rs = [rec(i + 1, g) for i, g in enumerate(GATES)]
    rs[0].update(kw)
    return reg(rs)

class T(unittest.TestCase):
    def test_valid_full(self):
        r = m.check_registry(full())
        self.assertEqual(r["status"], "valid", r)
        self.assertEqual(r["true_number"], "0/31")
        self.assertFalse(r["flips_true_number"])
        self.assertEqual(r["lights_lit"], 0)
        self.assertIsNone(r["price"])
        self.assertEqual(r["uncovered_gates"], [])

    def test_empty_pending(self):
        r = m.check_registry(reg([]))
        self.assertEqual(r["status"], "pending")
        self.assertEqual(len(r["uncovered_gates"]), 8)
        self.assertIn("no_rotation_record", r["errors"])

    def test_missing_gate_uncovered(self):
        r = m.check_registry(reg([rec(i + 1, g) for i, g in enumerate(GATES[:-1])]))
        self.assertEqual(r["status"], "pending")
        self.assertEqual(r["uncovered_gates"], [GATES[-1]])

    def test_declared_pct_mismatch(self):
        r = m.check_registry(one(declared_coverage_pct=99.0))
        self.assertEqual(r["status"], "invalid")
        self.assertTrue(any("declared_coverage_pct mismatch" in e for e in r["errors"]))

    def test_covered_exceeds_total(self):
        r = m.check_registry(one(covered_shifts=101, declared_coverage_pct=100.0))
        self.assertEqual(r["status"], "invalid")

    def test_distinct_exceeds_covered(self):
        r = m.check_registry(one(covered_shifts=2, distinct_seats=3,
                                 declared_coverage_pct=2.0))
        self.assertEqual(r["status"], "invalid")
        self.assertTrue(any("distinct_seats exceeds" in e for e in r["errors"]))

    def test_distinct_exceeds_seat_universe(self):
        r = m.check_registry(one(distinct_seats=5))
        self.assertEqual(r["status"], "invalid")

    def test_bool_not_int(self):
        r = m.check_registry(one(covered_shifts=True))
        self.assertEqual(r["status"], "invalid")

    def test_under_coverage_pending(self):
        r = m.check_registry(one(covered_shifts=70, declared_coverage_pct=70.0))
        self.assertEqual(r["status"], "pending")
        self.assertIn("junshi-rotation-1", r["under_rate_ids"])

    def test_single_seat_dependency_pending(self):
        r = m.check_registry(one(distinct_seats=1))
        self.assertEqual(r["status"], "pending")
        self.assertIn("junshi-rotation-1", r["under_rate_ids"])

    def test_exact_floors_pass(self):
        r = m.check_registry(one(covered_shifts=80, distinct_seats=2,
                                 declared_coverage_pct=80.0,
                                 longest_consecutive_shifts=7))
        self.assertEqual(r["status"], "valid", r)

    def test_overdue_unresolved_pending(self):
        r = m.check_registry(one(overdue_uncovered_shifts=3))
        self.assertEqual(r["status"], "pending")
        self.assertIn("junshi-rotation-1", r["unresolved_ids"])

    def test_overdue_exceeds_uncovered_invalid(self):
        r = m.check_registry(one(overdue_uncovered_shifts=11))
        self.assertEqual(r["status"], "invalid")

    def test_consecutive_over_limit_unresolved(self):
        r = m.check_registry(one(longest_consecutive_shifts=8))
        self.assertEqual(r["status"], "pending")
        self.assertIn("junshi-rotation-1", r["unresolved_ids"])

    def test_consecutive_exceeds_covered_invalid(self):
        r = m.check_registry(one(covered_shifts=4, distinct_seats=2,
                                 declared_coverage_pct=4.0,
                                 longest_consecutive_shifts=5))
        self.assertEqual(r["status"], "invalid")

    def test_consecutive_zero_with_coverage_invalid(self):
        r = m.check_registry(one(longest_consecutive_shifts=0))
        self.assertEqual(r["status"], "invalid")

    def test_min_coverage_too_loose(self):
        r = m.check_registry(one(min_coverage_pct=50))
        self.assertEqual(r["status"], "invalid")

    def test_min_distinct_one_too_loose(self):
        r = m.check_registry(one(min_distinct_seats=1))
        self.assertEqual(r["status"], "invalid")

    def test_max_consecutive_too_loose(self):
        r = m.check_registry(one(max_consecutive_shifts=31))
        self.assertEqual(r["status"], "invalid")

    def test_self_verified(self):
        r = m.check_registry(one(verified_by="liudi-seat"))
        self.assertEqual(r["status"], "invalid")

    def test_duplicate_gate_active(self):
        rs = [rec(i + 1, g) for i, g in enumerate(GATES)]
        rs.append(rec(99, GATES[0]))
        r = m.check_registry(reg(rs))
        self.assertEqual(r["status"], "invalid")

    def test_duplicate_hash(self):
        rs = [rec(i + 1, g) for i, g in enumerate(GATES)]
        rs[1]["rotation_hash"] = rs[0]["rotation_hash"]
        r = m.check_registry(reg(rs))
        self.assertEqual(r["status"], "invalid")

    def test_placeholder_ref(self):
        r = m.check_registry(one(rotation_ref="todo"))
        self.assertEqual(r["status"], "invalid")

    def test_rotation_after_recorded(self):
        r = m.check_registry(one(rotation_at="2026-12-25T00:20:00+08:00"))
        self.assertEqual(r["status"], "invalid")

    def test_proposed_pending(self):
        rs = [rec(i + 1, g) for i, g in enumerate(GATES)]
        rs.append(rec(99, GATES[0], status="proposed", verified_by=None))
        r = m.check_registry(reg(rs))
        self.assertEqual(r["status"], "pending")

    def test_retired_needs_reason(self):
        rs = [rec(i + 1, g) for i, g in enumerate(GATES)]
        rs.append(rec(99, GATES[0], status="retired"))
        r = m.check_registry(reg(rs))
        self.assertEqual(r["status"], "invalid")

    def test_synthetic_rejected(self):
        g = full(); g["synthetic"] = True; g["registry_hash"] = m.registry_digest(g)
        self.assertEqual(m.check_registry(g)["status"], "invalid")

    def test_price_rejected(self):
        g = full(); g["price"] = 15; g["registry_hash"] = m.registry_digest(g)
        self.assertEqual(m.check_registry(g)["status"], "invalid")

    def test_flips_rejected(self):
        g = full(); g["flips_true_number"] = True; g["registry_hash"] = m.registry_digest(g)
        r = m.check_registry(g)
        self.assertEqual(r["status"], "invalid")
        self.assertFalse(r["flips_true_number"])

    def test_lights_rejected(self):
        g = full(); g["lights_lit"] = 1; g["registry_hash"] = m.registry_digest(g)
        r = m.check_registry(g)
        self.assertEqual(r["status"], "invalid")
        self.assertEqual(r["lights_lit"], 0)

    def test_credential_field_rejected_no_echo(self):
        g = full(); g["records"][0]["api_key"] = "should-not-echo"
        g["registry_hash"] = m.registry_digest(g)
        r = m.check_registry(g)
        self.assertEqual(r["status"], "invalid")
        self.assertNotIn("should-not-echo", json.dumps(r))

    def test_counts_mismatch(self):
        g = full(); g["declared_counts"]["active"] = 0
        g["registry_hash"] = m.registry_digest(g)
        self.assertEqual(m.check_registry(g)["status"], "invalid")

    def test_hash_tamper(self):
        g = full(); g["records"][0]["covered_shifts"] = 95
        self.assertEqual(m.check_registry(g)["status"], "invalid")

    def test_no_network_imports(self):
        src = Path(m.__file__).read_text()
        for bad in ("urllib", "requests", "socket", "subprocess"):
            self.assertNotIn(f"import {bad}", src)

    def test_cli_dry_run(self):
        p = subprocess.run([sys.executable, m.__file__], capture_output=True, text=True)
        self.assertEqual(p.returncode, 1)
        d = json.loads(p.stdout)
        self.assertEqual(d["status"], "HOLD_NOT_RECORDED")
        self.assertEqual(d["true_number"], "0/31")
        self.assertFalse(d["flips_true_number"])

    def test_cli_valid_file(self):
        with tempfile.NamedTemporaryFile("w", suffix=".json", delete=False) as f:
            json.dump(full(), f); path = f.name
        p = subprocess.run([sys.executable, m.__file__, path], capture_output=True, text=True)
        self.assertEqual(p.returncode, 0, p.stdout)
        self.assertEqual(json.loads(p.stdout)["status"], "valid")

    def test_cli_unreadable(self):
        p = subprocess.run([sys.executable, m.__file__, "/nonexistent/x.json"],
                           capture_output=True, text=True)
        self.assertEqual(p.returncode, 2)

if __name__ == "__main__":
    unittest.main()
