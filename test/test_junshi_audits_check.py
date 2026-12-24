import hashlib, unittest
from junshi_audits_check import check_registry, registry_digest, main

GATES = ["roles", "seal", "questions", "rubric", "scoring", "judgement", "light", "registry"]
DECLARED = "2026-12-24T12:00:00+08:00"


def audit(n, gate, outcome="clean", **kw):
    a = {"audit_id": f"junshi-audit-{n}", "gate": gate,
         "auditor_seat": "sentinel", "owner_seat": "liudi-seat",
         "scope": f"{gate} gate independent audit scope",
         "audited_at": "2026-12-23T12:00:00+08:00",
         "outcome": outcome, "findings_count": 0,
         "remediation": None, "remediated_at": None,
         "evidence_hash": hashlib.sha256(f"audit-{n}".encode()).hexdigest(),
         "contains_answer_key": False, "contains_sealed_content": False}
    a.update(kw)
    return a


def reg(audits=None, stale=0):
    audits = audits if audits is not None else [audit(i + 1, g) for i, g in enumerate(GATES)]
    covered = {a["gate"] for a in audits
               if a["outcome"] in ("clean", "findings_remediated")}
    # stale audits do not cover; caller passes stale count and adjusts covered via gate removal
    counts = {"total": len(audits),
              "clean": sum(1 for a in audits if a["outcome"] == "clean"),
              "findings_open": sum(1 for a in audits if a["outcome"] == "findings_open"),
              "findings_remediated": sum(1 for a in audits if a["outcome"] == "findings_remediated"),
              "uncovered": len(set(GATES) - covered) + (stale if stale else 0),
              "stale": stale}
    r = {"set_id": "junshi-blind-v2", "registry_id": "junshi-blind-v2-audits-1",
         "declared_at": DECLARED, "declared_by": "deeprhys-chair",
         "audits": audits, "declared_counts": counts, "registry_hash": "",
         "true_number": "0/31", "price": None, "synthetic": False,
         "flips_true_number": False, "lights_lit": 0}
    r["registry_hash"] = registry_digest(r)
    return r


def rehash(r):
    r["registry_hash"] = registry_digest(r)
    return r


class AuditsCheck(unittest.TestCase):
    def test_ok_all_clean(self):
        r = check_registry(reg())
        self.assertEqual(r["status"], "ok")
        self.assertEqual(r["true_number"], "0/31")
        self.assertIs(r["flips_true_number"], False)
        self.assertIsNone(r["price"])
        self.assertEqual(r["lights_lit"], 0)

    def test_findings_open_pending_and_uncovered(self):
        audits = [audit(i + 1, g) for i, g in enumerate(GATES)]
        audits[0] = audit(1, "roles", outcome="findings_open", findings_count=2)
        r = check_registry(reg(audits))
        self.assertEqual(r["status"], "pending")
        self.assertEqual(r["uncovered_gates"], ["roles"])

    def test_remediated_covers(self):
        audits = [audit(i + 1, g) for i, g in enumerate(GATES)]
        audits[0] = audit(1, "roles", outcome="findings_remediated", findings_count=2,
                          remediation="findings fixed and re-audited clean",
                          remediated_at="2026-12-24T10:00:00+08:00")
        self.assertEqual(check_registry(reg(audits))["status"], "ok")

    def test_self_audit_rejected(self):
        audits = [audit(i + 1, g) for i, g in enumerate(GATES)]
        audits[0]["auditor_seat"] = "liudi-seat"
        self.assertEqual(check_registry(reg(audits))["status"], "invalid")

    def test_pipeline_auditor_rejected(self):
        audits = [audit(i + 1, g) for i, g in enumerate(GATES)]
        audits[0]["auditor_seat"] = "junshi-pipeline"
        self.assertEqual(check_registry(reg(audits))["status"], "invalid")

    def test_clean_with_findings_rejected(self):
        audits = [audit(i + 1, g) for i, g in enumerate(GATES)]
        audits[0]["findings_count"] = 1
        self.assertEqual(check_registry(reg(audits))["status"], "invalid")

    def test_open_zero_findings_rejected(self):
        audits = [audit(i + 1, g) for i, g in enumerate(GATES)]
        audits[0] = audit(1, "roles", outcome="findings_open", findings_count=0)
        self.assertEqual(check_registry(reg(audits))["status"], "invalid")

    def test_remediated_needs_remediation_and_time_order(self):
        audits = [audit(i + 1, g) for i, g in enumerate(GATES)]
        audits[0] = audit(1, "roles", outcome="findings_remediated", findings_count=1,
                          remediation=None,
                          remediated_at="2026-12-24T10:00:00+08:00")
        self.assertEqual(check_registry(reg(audits))["status"], "invalid")
        audits[0] = audit(1, "roles", outcome="findings_remediated", findings_count=1,
                          remediation="findings fixed and re-audited clean",
                          remediated_at="2026-12-22T10:00:00+08:00")
        self.assertEqual(check_registry(reg(audits))["status"], "invalid")

    def test_uncovered_gate_pending_named(self):
        audits = [audit(i + 1, g) for i, g in enumerate(GATES[:-1])]
        r = check_registry(reg(audits))
        self.assertEqual(r["status"], "pending")
        self.assertEqual(r["uncovered_gates"], ["registry"])

    def test_stale_audit_not_covering(self):
        audits = [audit(i + 1, g) for i, g in enumerate(GATES)]
        audits[0] = audit(1, "roles", audited_at="2026-09-01T12:00:00+08:00")
        r = check_registry(reg(audits, stale=1))
        self.assertEqual(r["status"], "pending")
        self.assertEqual(r["stale_audits"], ["junshi-audit-1"])
        self.assertEqual(r["uncovered_gates"], ["roles"])

    def test_duplicate_evidence_rejected(self):
        audits = [audit(i + 1, g) for i, g in enumerate(GATES)]
        audits[1]["evidence_hash"] = audits[0]["evidence_hash"]
        self.assertEqual(check_registry(reg(audits))["status"], "invalid")

    def test_counts_mismatch_and_bool_rejected(self):
        r = reg()
        r["declared_counts"]["clean"] = 7
        self.assertEqual(check_registry(rehash(r))["status"], "invalid")
        r = reg()
        r["declared_counts"]["findings_open"] = False
        self.assertEqual(check_registry(rehash(r))["status"], "invalid")

    def test_synthetic_price_flips_lights_rejected(self):
        for k, v in [("synthetic", True), ("price", 1),
                     ("flips_true_number", True), ("lights_lit", 1),
                     ("true_number", "1/31")]:
            r = reg()
            r[k] = v
            self.assertEqual(check_registry(rehash(r))["status"], "invalid", k)

    def test_credential_field_rejected_no_echo(self):
        r = reg()
        r["audits"][0]["api_key"] = "should-not-echo"
        out = check_registry(rehash(r))
        self.assertEqual(out["status"], "invalid")
        self.assertNotIn("should-not-echo", str(out))

    def test_sealed_flags_rejected(self):
        for k in ("contains_answer_key", "contains_sealed_content"):
            audits = [audit(i + 1, g) for i, g in enumerate(GATES)]
            audits[0][k] = True
            self.assertEqual(check_registry(reg(audits))["status"], "invalid", k)

    def test_empty_invalid(self):
        self.assertEqual(check_registry(reg([]))["status"], "invalid")

    def test_hash_tamper_rejected(self):
        r = reg()
        r["audits"][0]["scope"] = "tampered scope after hashing"
        self.assertEqual(check_registry(r)["status"], "invalid")

    def test_bool_findings_rejected(self):
        audits = [audit(i + 1, g) for i, g in enumerate(GATES)]
        audits[0]["findings_count"] = False
        self.assertEqual(check_registry(reg(audits))["status"], "invalid")

    def test_main_no_args_hold(self):
        self.assertEqual(main([]), 1)


if __name__ == "__main__":
    unittest.main()
