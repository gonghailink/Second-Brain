import copy, hashlib, unittest
from junshi_gaps_check import check_registry, registry_digest, main

GATES = ["roles", "seal", "questions", "rubric", "scoring", "judgement", "light", "registry"]
DECLARED = "2026-12-24T12:00:00+08:00"


def gap(n, gate, status="closed", **kw):
    g = {"gap_id": f"junshi-gap-{n}", "gate": gate,
         "title": f"{gate} gate known gap item",
         "owner_seat": "liudi-seat", "severity": "normal", "status": status,
         "opened_at": "2026-12-20T12:00:00+08:00",
         "mitigation": "gap fixed and verified by readback",
         "closed_at": "2026-12-23T12:00:00+08:00",
         "closed_by": "deeprhys-chair",
         "evidence_hash": hashlib.sha256(f"gap-{n}".encode()).hexdigest(),
         "contains_answer_key": False, "contains_sealed_content": False}
    g.update(kw)
    return g


def reg(gaps=None):
    gaps = gaps if gaps is not None else [gap(i + 1, g) for i, g in enumerate(GATES)]
    counts = {"total": len(gaps),
              "open": sum(1 for g in gaps if g["status"] == "open"),
              "mitigated": sum(1 for g in gaps if g["status"] == "mitigated"),
              "closed": sum(1 for g in gaps if g["status"] == "closed"),
              "uncovered": len(set(GATES) - {g["gate"] for g in gaps}),
              "stale_open": 0}
    r = {"set_id": "junshi-blind-v2", "registry_id": "junshi-blind-v2-gaps-1",
         "declared_at": DECLARED, "declared_by": "deeprhys-chair",
         "gaps": gaps, "declared_counts": counts, "registry_hash": "",
         "true_number": "0/31", "price": None, "synthetic": False,
         "flips_true_number": False, "lights_lit": 0}
    r["registry_hash"] = registry_digest(r)
    return r


def rehash(r):
    r["registry_hash"] = registry_digest(r)
    return r


class GapsCheck(unittest.TestCase):
    def test_ok_all_closed(self):
        r = check_registry(reg())
        self.assertEqual(r["status"], "ok")
        self.assertEqual(r["true_number"], "0/31")
        self.assertIs(r["flips_true_number"], False)
        self.assertIsNone(r["price"])
        self.assertEqual(r["lights_lit"], 0)

    def test_open_is_pending(self):
        gaps = [gap(i + 1, g) for i, g in enumerate(GATES)]
        gaps[0] = gap(1, "roles", status="open", mitigation=None,
                      closed_at=None, closed_by=None, evidence_hash=None)
        self.assertEqual(check_registry(reg(gaps))["status"], "pending")

    def test_mitigated_needs_mitigation(self):
        gaps = [gap(i + 1, g) for i, g in enumerate(GATES)]
        gaps[0] = gap(1, "roles", status="mitigated", mitigation=None,
                      closed_at=None, closed_by=None, evidence_hash=None)
        self.assertEqual(check_registry(reg(gaps))["status"], "invalid")

    def test_uncovered_gate_pending_named(self):
        gaps = [gap(i + 1, g) for i, g in enumerate(GATES[:-1])]
        r = check_registry(reg(gaps))
        self.assertEqual(r["status"], "pending")
        self.assertEqual(r["uncovered_gates"], ["registry"])

    def test_stale_open_named(self):
        gaps = [gap(i + 1, g) for i, g in enumerate(GATES)]
        gaps[0] = gap(1, "roles", status="open", mitigation=None,
                      closed_at=None, closed_by=None, evidence_hash=None,
                      opened_at="2026-10-01T12:00:00+08:00")
        r = reg(gaps)
        r["declared_counts"]["stale_open"] = 1
        r = check_registry(rehash(r))
        self.assertEqual(r["status"], "pending")
        self.assertEqual(r["stale_open_gaps"], ["junshi-gap-1"])

    def test_pipeline_owner_rejected(self):
        gaps = [gap(i + 1, g) for i, g in enumerate(GATES)]
        gaps[0]["owner_seat"] = "junshi-pipeline"
        self.assertEqual(check_registry(reg(gaps))["status"], "invalid")

    def test_owner_cannot_close_own(self):
        gaps = [gap(i + 1, g) for i, g in enumerate(GATES)]
        gaps[0]["owner_seat"] = "deeprhys-chair"
        self.assertEqual(check_registry(reg(gaps))["status"], "invalid")

    def test_closed_needs_evidence(self):
        gaps = [gap(i + 1, g) for i, g in enumerate(GATES)]
        gaps[0]["evidence_hash"] = None
        self.assertEqual(check_registry(reg(gaps))["status"], "invalid")

    def test_duplicate_evidence_rejected(self):
        gaps = [gap(i + 1, g) for i, g in enumerate(GATES)]
        gaps[1]["evidence_hash"] = gaps[0]["evidence_hash"]
        self.assertEqual(check_registry(reg(gaps))["status"], "invalid")

    def test_open_with_closure_fields_rejected(self):
        gaps = [gap(i + 1, g) for i, g in enumerate(GATES)]
        gaps[0] = gap(1, "roles", status="open", mitigation=None,
                      evidence_hash=None)
        self.assertEqual(check_registry(reg(gaps))["status"], "invalid")

    def test_counts_mismatch_rejected(self):
        r = reg()
        r["declared_counts"]["closed"] = 7
        self.assertEqual(check_registry(rehash(r))["status"], "invalid")

    def test_bool_count_rejected(self):
        r = reg()
        r["declared_counts"]["open"] = False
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
        r["gaps"][0]["api_key"] = "should-not-echo"
        out = check_registry(rehash(r))
        self.assertEqual(out["status"], "invalid")
        self.assertNotIn("should-not-echo", str(out))

    def test_sealed_flags_rejected(self):
        for k in ("contains_answer_key", "contains_sealed_content"):
            gaps = [gap(i + 1, g) for i, g in enumerate(GATES)]
            gaps[0][k] = True
            self.assertEqual(check_registry(reg(gaps))["status"], "invalid", k)

    def test_empty_invalid(self):
        r = reg([])
        self.assertEqual(check_registry(r)["status"], "invalid")

    def test_hash_tamper_rejected(self):
        r = reg()
        r["gaps"][0]["title"] = "tampered title after hashing"
        self.assertEqual(check_registry(r)["status"], "invalid")

    def test_main_no_args_hold(self):
        self.assertEqual(main([]), 1)


if __name__ == "__main__":
    unittest.main()
