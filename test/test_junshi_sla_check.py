import copy, unittest
from junshi_sla_check import GATES, check_registry, main, registry_digest


def sla(i, gate, **kw):
    s = {"sla_id": f"junshi-sla-{i}", "gate": gate, "severity": "normal",
         "title": f"{gate} gate sla target", "owner_seat": "liudi-seat",
         "ack_target_hours": 4, "resolve_target_hours": 48,
         "ack_measured_hours": 2, "resolve_measured_hours": 20,
         "status": "met", "waiver_by": None,
         "rationale": "response and resolve targets for this gate",
         "contains_answer_key": False, "contains_sealed_content": False}
    s.update(kw)
    return s


def reg(slas=None, **kw):
    if slas is None:
        slas = [sla(i + 1, g) for i, g in enumerate(sorted(GATES))]
    counts = {"total": len(slas), "met": 0, "breached": 0,
              "unmeasured": 0, "waived": 0,
              "uncovered": len(GATES - {s["gate"] for s in slas})}
    for s in slas:
        if s["status"] in counts:
            counts[s["status"]] += 1
    r = {"set_id": "junshi-blind-v2", "registry_id": "junshi-blind-v2-sla-1",
         "declared_at": "2026-12-24T22:00:00+08:00",
         "declared_by": "deeprhys-chair", "slas": slas,
         "declared_counts": counts, "registry_hash": "",
         "true_number": "0/31", "price": None, "synthetic": False,
         "flips_true_number": False, "lights_lit": 0}
    r.update(kw)
    r["registry_hash"] = registry_digest(r)
    return r


class SlaCheck(unittest.TestCase):
    def test_ok_all_met(self):
        r = check_registry(reg())
        self.assertEqual(r["status"], "ok")
        self.assertEqual(r["true_number"], "0/31")
        self.assertFalse(r["flips_true_number"])
        self.assertIsNone(r["price"])

    def test_breached_pending_not_hidden(self):
        slas = [sla(i + 1, g) for i, g in enumerate(sorted(GATES))]
        slas[0].update(status="breached", ack_measured_hours=9)
        r = check_registry(reg(slas))
        self.assertEqual(r["status"], "pending")
        self.assertEqual(r["counts"]["breached"], 1)

    def test_breach_labelled_met_invalid(self):
        slas = [sla(i + 1, g) for i, g in enumerate(sorted(GATES))]
        slas[0].update(ack_measured_hours=9)
        self.assertEqual(check_registry(reg(slas))["status"], "invalid")

    def test_unmeasured_pending(self):
        slas = [sla(i + 1, g) for i, g in enumerate(sorted(GATES))]
        slas[0].update(status="unmeasured", ack_measured_hours=None,
                       resolve_measured_hours=None)
        r = check_registry(reg(slas))
        self.assertEqual(r["status"], "pending")
        self.assertEqual(r["counts"]["unmeasured"], 1)

    def test_unmeasured_labelled_met_invalid(self):
        slas = [sla(i + 1, g) for i, g in enumerate(sorted(GATES))]
        slas[0].update(ack_measured_hours=None)
        self.assertEqual(check_registry(reg(slas))["status"], "invalid")

    def test_waived_breach_by_chair_pending(self):
        slas = [sla(i + 1, g) for i, g in enumerate(sorted(GATES))]
        slas[0].update(status="waived", ack_measured_hours=9,
                       waiver_by="deeprhys-chair")
        self.assertEqual(check_registry(reg(slas))["status"], "pending")

    def test_waived_not_breached_invalid(self):
        slas = [sla(i + 1, g) for i, g in enumerate(sorted(GATES))]
        slas[0].update(status="waived", waiver_by="deeprhys-chair")
        self.assertEqual(check_registry(reg(slas))["status"], "invalid")

    def test_waived_by_pipeline_invalid(self):
        slas = [sla(i + 1, g) for i, g in enumerate(sorted(GATES))]
        slas[0].update(status="waived", ack_measured_hours=9,
                       waiver_by="junshi-pipeline")
        self.assertEqual(check_registry(reg(slas))["status"], "invalid")

    def test_missing_gate_uncovered(self):
        slas = [sla(i + 1, g) for i, g in enumerate(sorted(GATES)[:-1])]
        r = check_registry(reg(slas))
        self.assertEqual(r["status"], "pending")
        self.assertEqual(len(r["uncovered_gates"]), 1)

    def test_duplicate_gate_severity_invalid(self):
        slas = [sla(i + 1, g) for i, g in enumerate(sorted(GATES))]
        slas.append(sla(99, sorted(GATES)[0]))
        self.assertEqual(check_registry(reg(slas))["status"], "invalid")

    def test_ack_target_over_resolve_invalid(self):
        slas = [sla(i + 1, g) for i, g in enumerate(sorted(GATES))]
        slas[0].update(ack_target_hours=72)
        self.assertEqual(check_registry(reg(slas))["status"], "invalid")

    def test_ack_measured_over_resolve_invalid(self):
        slas = [sla(i + 1, g) for i, g in enumerate(sorted(GATES))]
        slas[0].update(ack_measured_hours=30, resolve_measured_hours=20,
                       status="breached")
        self.assertEqual(check_registry(reg(slas))["status"], "invalid")

    def test_bool_hours_invalid(self):
        slas = [sla(i + 1, g) for i, g in enumerate(sorted(GATES))]
        slas[0].update(ack_target_hours=True)
        self.assertEqual(check_registry(reg(slas))["status"], "invalid")

    def test_pipeline_owner_invalid(self):
        slas = [sla(i + 1, g) for i, g in enumerate(sorted(GATES))]
        slas[0].update(owner_seat="junshi-pipeline")
        self.assertEqual(check_registry(reg(slas))["status"], "invalid")

    def test_answer_key_flag_invalid(self):
        slas = [sla(i + 1, g) for i, g in enumerate(sorted(GATES))]
        slas[0].update(contains_answer_key=True)
        self.assertEqual(check_registry(reg(slas))["status"], "invalid")

    def test_synthetic_and_price_and_lights_invalid(self):
        self.assertEqual(check_registry(reg(synthetic=True))["status"], "invalid")
        self.assertEqual(check_registry(reg(price=1))["status"], "invalid")
        self.assertEqual(check_registry(reg(lights_lit=1))["status"], "invalid")
        self.assertEqual(check_registry(reg(flips_true_number=True))["status"], "invalid")

    def test_credential_field_rejected_no_echo(self):
        r = reg()
        r["slas"][0]["api_key"] = "should-not-echo"
        r["registry_hash"] = registry_digest(r)
        out = check_registry(r)
        self.assertEqual(out["status"], "invalid")
        self.assertNotIn("should-not-echo", str(out))

    def test_hash_and_counts_tamper_invalid(self):
        r = reg()
        r["declared_counts"]["met"] = 0
        self.assertEqual(check_registry(r)["status"], "invalid")
        r2 = reg()
        r2["registry_hash"] = "0" * 64
        self.assertEqual(check_registry(r2)["status"], "invalid")

    def test_empty_invalid_and_dry_run(self):
        self.assertEqual(check_registry(reg([]))["status"], "invalid")
        self.assertEqual(main([]), 1)


if __name__ == "__main__":
    unittest.main()
