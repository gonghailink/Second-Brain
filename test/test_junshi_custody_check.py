import copy, hashlib, json, subprocess, sys, tempfile, unittest
from pathlib import Path
import junshi_custody_check as m

GATES = sorted(m.GATES)

def rec(i, gate, **kw):
    r = {"custody_id": f"junshi-custody-{i}", "gate": gate,
         "subject_ref": f"gate {gate} sealed material custody chain",
         "custody_hash": hashlib.sha256(f"custody-{i}".encode()).hexdigest(),
         "from_seat": "liudi-seat", "to_seat": "deeprhys-chair",
         "total_transfers": 200, "acknowledged_transfers": 200,
         "declared_ack_pct": 100.0, "min_ack_pct": 90,
         "unacknowledged_transfers": 0,
         "observed_gap_hours": 2, "max_gap_hours": 24,
         "last_transfer_at": "2026-12-25T00:00:00+08:00", "status": "active",
         "recorded_by": "liudi-seat", "verified_by": "sentinel",
         "recorded_at": "2026-12-25T00:10:00+08:00", "retired_reason": None,
         "contains_answer_key": False, "contains_sealed_content": False}
    r.update(kw)
    return r

def reg(records, counts=None, **kw):
    if counts is None:
        counts = {"total": len(records), "active": 0, "retired": 0, "proposed": 0,
                  "uncovered": 0, "under_rate": 0, "unresolved": 0, "stale": 0,
                  "incomplete": 0}
        covered = set()
        for r in records:
            if r["status"] in counts:
                counts[r["status"]] += 1
            if r["status"] == "active":
                rate = r["acknowledged_transfers"] * 100.0 / r["total_transfers"] if r["total_transfers"] else 0
                under = rate < r["min_ack_pct"]
                un = r["unacknowledged_transfers"] > 0
                st = r["observed_gap_hours"] > r["max_gap_hours"]
                if under:
                    counts["under_rate"] += 1
                if un:
                    counts["unresolved"] += 1
                if st:
                    counts["stale"] += 1
                if not under and not un and not st:
                    covered.add(r["gate"])
        counts["uncovered"] = len(m.GATES - covered)
    g = {"set_id": "junshi-blind-v2", "registry_id": "junshi-blind-v2-custody-1",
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
        self.assertEqual(r["counts"]["uncovered"], 0)

    def test_empty_pending(self):
        r = m.check_registry(reg([]))
        self.assertEqual(r["status"], "pending")
        self.assertIn("no_custody_record", r["errors"])
        self.assertEqual(len(r["uncovered_gates"]), 8)

    def test_ack_rate_mismatch(self):
        r = m.check_registry(full(declared_ack_pct=1.0))
        self.assertEqual(r["status"], "invalid")
        self.assertTrue(any("mismatch derived 100.0" in e for e in r["errors"]))

    def test_under_rate_and_unresolved_pending(self):
        recs = [rec(i + 1, g) for i, g in enumerate(GATES)]
        recs[0].update(acknowledged_transfers=40, declared_ack_pct=20.0,
                       unacknowledged_transfers=160)
        r = m.check_registry(reg(recs))
        self.assertEqual(r["status"], "pending", r)
        self.assertEqual(r["under_rate_ids"], ["junshi-custody-1"])
        self.assertEqual(r["unresolved_ids"], ["junshi-custody-1"])
        self.assertIn(recs[0]["gate"], r["uncovered_gates"])

    def test_unacknowledged_hidden_invalid(self):
        recs = [rec(i + 1, g) for i, g in enumerate(GATES)]
        recs[0].update(acknowledged_transfers=190, declared_ack_pct=95.0,
                       unacknowledged_transfers=0)
        r = m.check_registry(reg(recs))
        self.assertEqual(r["status"], "invalid")
        self.assertTrue(any("unacknowledged_transfers mismatch derived 10" in e
                            for e in r["errors"]))

    def test_unresolved_above_floor_still_pending(self):
        recs = [rec(i + 1, g) for i, g in enumerate(GATES)]
        recs[0].update(acknowledged_transfers=190, declared_ack_pct=95.0,
                       unacknowledged_transfers=10)
        r = m.check_registry(reg(recs))
        self.assertEqual(r["status"], "pending", r)
        self.assertEqual(r["under_rate_ids"], [])
        self.assertEqual(r["unresolved_ids"], ["junshi-custody-1"])

    def test_stale_gap_pending(self):
        recs = [rec(i + 1, g) for i, g in enumerate(GATES)]
        recs[0].update(observed_gap_hours=25)
        r = m.check_registry(reg(recs))
        self.assertEqual(r["status"], "pending", r)
        self.assertEqual(r["stale_ids"], ["junshi-custody-1"])
        self.assertIn(recs[0]["gate"], r["uncovered_gates"])

    def test_gap_at_limit_covers(self):
        r = m.check_registry(full(observed_gap_hours=24))
        self.assertEqual(r["status"], "valid", r)

    def test_max_gap_too_loose_invalid(self):
        r = m.check_registry(full(max_gap_hours=721))
        self.assertEqual(r["status"], "invalid")

    def test_self_transfer_invalid(self):
        r = m.check_registry(full(to_seat="liudi-seat"))
        self.assertEqual(r["status"], "invalid")
        self.assertTrue(any("self-transfer" in e for e in r["errors"]))

    def test_unknown_seat_invalid(self):
        r = m.check_registry(full(from_seat="outsider"))
        self.assertEqual(r["status"], "invalid")

    def test_ack_exceeds_total_invalid(self):
        r = m.check_registry(full(acknowledged_transfers=201))
        self.assertEqual(r["status"], "invalid")

    def test_bool_counts_invalid(self):
        r = m.check_registry(full(total_transfers=True))
        self.assertEqual(r["status"], "invalid")

    def test_min_ack_too_loose_invalid(self):
        r = m.check_registry(full(min_ack_pct=49))
        self.assertEqual(r["status"], "invalid")

    def test_duplicate_id_invalid(self):
        recs = [rec(i + 1, g) for i, g in enumerate(GATES)]
        recs[1]["custody_id"] = recs[0]["custody_id"]
        r = m.check_registry(reg(recs))
        self.assertEqual(r["status"], "invalid")

    def test_duplicate_active_hash_invalid(self):
        recs = [rec(i + 1, g) for i, g in enumerate(GATES)]
        recs[1]["custody_hash"] = recs[0]["custody_hash"]
        r = m.check_registry(reg(recs))
        self.assertEqual(r["status"], "invalid")

    def test_duplicate_active_gate_invalid(self):
        recs = [rec(i + 1, g) for i, g in enumerate(GATES)]
        recs[1]["gate"] = recs[0]["gate"]
        r = m.check_registry(reg(recs))
        self.assertEqual(r["status"], "invalid")

    def test_self_verified_invalid(self):
        r = m.check_registry(full(verified_by="liudi-seat"))
        self.assertEqual(r["status"], "invalid")

    def test_proposed_pending(self):
        recs = [rec(i + 1, g) for i, g in enumerate(GATES)]
        recs[0].update(status="proposed", verified_by=None)
        r = m.check_registry(reg(recs))
        self.assertEqual(r["status"], "pending", r)
        self.assertEqual(r["counts"]["proposed"], 1)

    def test_retired_needs_reason(self):
        recs = [rec(i + 1, g) for i, g in enumerate(GATES)]
        recs[0].update(status="retired", retired_reason=None)
        r = m.check_registry(reg(recs))
        self.assertEqual(r["status"], "invalid")

    def test_declared_counts_mismatch(self):
        g = full()
        g["declared_counts"]["uncovered"] = 3
        g["registry_hash"] = m.registry_digest(g)
        r = m.check_registry(g)
        self.assertEqual(r["status"], "invalid")

    def test_registry_hash_mismatch(self):
        g = full()
        g["registry_hash"] = "0" * 64
        r = m.check_registry(g)
        self.assertEqual(r["status"], "invalid")

    def test_true_number_price_flips_lights_locked(self):
        for kw in ({"true_number": "1/31"}, {"price": 1},
                   {"flips_true_number": True}, {"lights_lit": 1},
                   {"synthetic": True}):
            r = m.check_registry(full(**{}) if False else reg(
                [rec(i + 1, g) for i, g in enumerate(GATES)], **kw))
            self.assertEqual(r["status"], "invalid", kw)
            self.assertEqual(r["true_number"], "0/31")
            self.assertFalse(r["flips_true_number"])
            self.assertEqual(r["lights_lit"], 0)
            self.assertIsNone(r["price"])

    def test_credential_field_rejected_not_echoed(self):
        recs = [rec(i + 1, g) for i, g in enumerate(GATES)]
        g = reg(recs)
        g["records"][0]["api_key"] = "should-not-echo"
        g["registry_hash"] = m.registry_digest(g)
        r = m.check_registry(g)
        self.assertEqual(r["status"], "invalid")
        self.assertNotIn("should-not-echo", json.dumps(r))

    def test_sealed_content_flags_locked(self):
        for kw in ({"contains_answer_key": True},
                   {"contains_sealed_content": True}):
            r = m.check_registry(full(**kw))
            self.assertEqual(r["status"], "invalid", kw)

    def test_last_transfer_after_recorded_invalid(self):
        r = m.check_registry(full(last_transfer_at="2026-12-25T00:20:00+08:00"))
        self.assertEqual(r["status"], "invalid")

    def test_naive_datetime_invalid(self):
        r = m.check_registry(full(recorded_at="2026-12-25T00:10:00"))
        self.assertEqual(r["status"], "invalid")

    def test_placeholder_subject_invalid(self):
        r = m.check_registry(full(subject_ref="todo"))
        self.assertEqual(r["status"], "invalid")

    def test_no_network_imports(self):
        src = Path(m.__file__).read_text()
        for bad in ("urllib", "requests", "socket", "subprocess"):
            self.assertNotIn(bad, src)

    def test_cli_no_arg_hold(self):
        p = subprocess.run([sys.executable, m.__file__],
                           capture_output=True, text=True)
        self.assertEqual(p.returncode, 1)
        out = json.loads(p.stdout)
        self.assertEqual(out["status"], "HOLD_NOT_RECORDED")
        self.assertFalse(out["flips_true_number"])

    def test_cli_valid_and_unreadable(self):
        with tempfile.TemporaryDirectory() as d:
            f = Path(d) / "reg.json"
            f.write_text(json.dumps(full()))
            p = subprocess.run([sys.executable, m.__file__, str(f)],
                               capture_output=True, text=True)
            self.assertEqual(p.returncode, 0, p.stdout)
            self.assertEqual(json.loads(p.stdout)["status"], "valid")
            f.write_text("{bad json")
            p = subprocess.run([sys.executable, m.__file__, str(f)],
                               capture_output=True, text=True)
            self.assertEqual(p.returncode, 2)

if __name__ == "__main__":
    unittest.main()
