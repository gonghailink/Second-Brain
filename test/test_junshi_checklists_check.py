import copy, hashlib, unittest
import junshi_checklists_check as m

GATES = ["roles", "seal", "questions", "rubric", "scoring", "judgement", "light", "registry"]

def h(s):
    return hashlib.sha256(s.encode()).hexdigest()

def entry(i, gate, **kw):
    e = {"checklist_id": f"junshi-chk-{i}", "gate": gate,
         "items": [{"item_ref": "gate-artifact-present", "required": True,
                    "state": "done", "na_reason": None},
                   {"item_ref": "optional-cross-check", "required": False,
                    "state": "na", "na_reason": "not applicable this round"}],
         "checklist_hash": h(f"chk-{i}"), "status": "active",
         "recorded_by": "liudi-seat", "verified_by": "sentinel",
         "recorded_at": f"2026-12-24T10:{i:02d}:00+08:00",
         "retired_reason": None,
         "contains_answer_key": False, "contains_sealed_content": False}
    e.update(kw)
    return e

def reg(entries, counts=None):
    if counts is None:
        counts = {"total": len(entries),
                  "active": sum(1 for e in entries if e["status"] == "active"),
                  "retired": sum(1 for e in entries if e["status"] == "retired"),
                  "proposed": sum(1 for e in entries if e["status"] == "proposed"),
                  "uncovered": 0, "incomplete": 0}
    r = {"set_id": "junshi-blind-v2", "registry_id": "junshi-blind-v2-checklists-1",
         "declared_at": "2026-12-24T12:00:00+08:00", "declared_by": "deeprhys-chair",
         "checklists": entries, "declared_counts": counts, "registry_hash": "",
         "true_number": "0/31", "price": None, "synthetic": False,
         "flips_true_number": False, "lights_lit": 0}
    r["registry_hash"] = m.registry_digest(r)
    return r

def full():
    return [entry(i + 1, g) for i, g in enumerate(GATES)]

class T(unittest.TestCase):
    def test_valid_full(self):
        r = m.check_registry(reg(full()))
        self.assertEqual(r["status"], "valid", r["errors"])
        self.assertEqual(r["true_number"], "0/31")
        self.assertFalse(r["flips_true_number"])
        self.assertIsNone(r["price"])
        self.assertEqual(r["lights_lit"], 0)

    def test_empty_pending(self):
        r = m.check_registry(reg([], {"total": 0, "active": 0, "retired": 0,
                                       "proposed": 0, "uncovered": 8, "incomplete": 0}))
        self.assertEqual(r["status"], "pending")
        self.assertIn("no_checklist_record", r["errors"])

    def test_missing_gate_pending(self):
        es = full()[:-1]
        c = {"total": 7, "active": 7, "retired": 0, "proposed": 0,
             "uncovered": 1, "incomplete": 0}
        r = m.check_registry(reg(es, c))
        self.assertEqual(r["status"], "pending", r["errors"])
        self.assertEqual(r["uncovered_gates"], ["registry"])

    def test_required_pending_incomplete_invalid(self):
        es = full()
        es[0]["items"][0]["state"] = "pending"
        c = {"total": 8, "active": 8, "retired": 0, "proposed": 0,
             "uncovered": 1, "incomplete": 1}
        r = m.check_registry(reg(es, c))
        self.assertEqual(r["status"], "invalid")
        self.assertEqual(r["incomplete_checklists"], ["junshi-chk-1"])

    def test_required_na_not_done(self):
        es = full()
        es[0]["items"][0].update(state="na", na_reason="skipped this round ok")
        r = m.check_registry(reg(es))
        self.assertEqual(r["status"], "invalid")

    def test_na_without_reason(self):
        es = full()
        es[0]["items"][1]["na_reason"] = None
        r = m.check_registry(reg(es))
        self.assertEqual(r["status"], "invalid")

    def test_na_reason_on_done(self):
        es = full()
        es[0]["items"][0]["na_reason"] = "should not be here"
        r = m.check_registry(reg(es))
        self.assertEqual(r["status"], "invalid")

    def test_no_required_item(self):
        es = full()
        es[0]["items"][0]["required"] = False
        r = m.check_registry(reg(es))
        self.assertEqual(r["status"], "invalid")

    def test_duplicate_item_ref(self):
        es = full()
        es[0]["items"][1]["item_ref"] = "gate-artifact-present"
        r = m.check_registry(reg(es))
        self.assertEqual(r["status"], "invalid")

    def test_empty_items(self):
        es = full()
        es[0]["items"] = []
        r = m.check_registry(reg(es))
        self.assertEqual(r["status"], "invalid")

    def test_self_verified(self):
        es = full()
        es[0]["verified_by"] = "liudi-seat"
        r = m.check_registry(reg(es))
        self.assertEqual(r["status"], "invalid")

    def test_pipeline_recorder_rejected(self):
        es = full()
        es[0]["recorded_by"] = "junshi-pipeline"
        r = m.check_registry(reg(es))
        self.assertEqual(r["status"], "invalid")

    def test_duplicate_active_gate(self):
        es = full() + [entry(9, "roles")]
        r = m.check_registry(reg(es))
        self.assertEqual(r["status"], "invalid")

    def test_duplicate_hash(self):
        es = full()
        es[1]["checklist_hash"] = es[0]["checklist_hash"]
        r = m.check_registry(reg(es))
        self.assertEqual(r["status"], "invalid")

    def test_proposed_pending(self):
        es = full()
        es[0].update(status="proposed", verified_by=None)
        c = {"total": 8, "active": 7, "retired": 0, "proposed": 1,
             "uncovered": 1, "incomplete": 0}
        r = m.check_registry(reg(es, c))
        self.assertEqual(r["status"], "pending", r["errors"])

    def test_proposed_with_verifier_invalid(self):
        es = full()
        es[0]["status"] = "proposed"
        r = m.check_registry(reg(es))
        self.assertEqual(r["status"], "invalid")

    def test_retired_needs_reason(self):
        es = full()
        es[0].update(status="retired", verified_by=None)
        r = m.check_registry(reg(es))
        self.assertEqual(r["status"], "invalid")

    def test_counts_mismatch(self):
        r0 = reg(full())
        r0["declared_counts"]["active"] = 7
        r0["registry_hash"] = m.registry_digest(r0)
        r = m.check_registry(r0)
        self.assertEqual(r["status"], "invalid")

    def test_bool_count_rejected(self):
        r0 = reg(full())
        r0["declared_counts"]["incomplete"] = False
        r0["registry_hash"] = m.registry_digest(r0)
        r = m.check_registry(r0)
        self.assertEqual(r["status"], "invalid")

    def test_hash_tamper(self):
        r0 = reg(full())
        r0["declared_by"] = "sentinel"
        r = m.check_registry(r0)
        self.assertEqual(r["status"], "invalid")

    def test_credential_field_rejected_no_echo(self):
        r0 = reg(full())
        r0["checklists"][0]["api_key"] = "should-not-echo"
        r0["registry_hash"] = m.registry_digest(r0)
        r = m.check_registry(r0)
        self.assertEqual(r["status"], "invalid")
        self.assertNotIn("should-not-echo", str(r["errors"]))

    def test_synthetic_and_flips_rejected(self):
        for k, v in [("synthetic", True), ("flips_true_number", True),
                     ("price", 1), ("lights_lit", 1), ("true_number", "1/31")]:
            r0 = reg(full())
            r0[k] = v
            r0["registry_hash"] = m.registry_digest(r0)
            self.assertEqual(m.check_registry(r0)["status"], "invalid", k)

    def test_answer_key_flag_rejected(self):
        es = full()
        es[0]["contains_answer_key"] = True
        r = m.check_registry(reg(es))
        self.assertEqual(r["status"], "invalid")

    def test_recorded_backwards(self):
        es = full()
        es[1]["recorded_at"] = "2026-12-24T09:00:00+08:00"
        r = m.check_registry(reg(es))
        self.assertEqual(r["status"], "invalid")

    def test_main_dry_run(self):
        self.assertEqual(m.main([]), 1)

if __name__ == "__main__":
    unittest.main()
