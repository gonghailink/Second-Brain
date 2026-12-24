import copy, hashlib, unittest
from junshi_drills_check import check_registry, registry_digest, main

GATES = ["roles", "seal", "questions", "rubric", "scoring", "judgement", "light", "registry"]


def drill(i, gate, outcome="passed", drilled="2026-12-20T10:00:00+08:00"):
    return {"drill_id": f"junshi-drill-{i}", "gate": gate,
            "title": f"{gate} gate rehearsal drill", "owner_seat": "liudi-seat",
            "drilled_at": drilled, "duration_minutes": 30, "outcome": outcome,
            "findings": "rehearsal findings recorded in detail",
            "evidence_hash": hashlib.sha256(f"ev-{i}".encode()).hexdigest() if outcome == "passed" else None,
            "contains_answer_key": False, "contains_sealed_content": False}


def reg(drills=None):
    if drills is None:
        drills = [drill(i + 1, g) for i, g in enumerate(GATES)]
    counts = {"total": len(drills),
              "passed": sum(1 for d in drills if d["outcome"] == "passed"),
              "failed": sum(1 for d in drills if d["outcome"] == "failed"),
              "aborted": sum(1 for d in drills if d["outcome"] == "aborted"),
              "uncovered": len(set(GATES) - {d["gate"] for d in drills if d["outcome"] == "passed"}),
              "stale": 0}
    r = {"set_id": "junshi-blind-v2", "registry_id": "junshi-blind-v2-drills-1",
         "declared_at": "2026-12-24T10:00:00+08:00", "declared_by": "deeprhys-chair",
         "drills": drills, "declared_counts": counts, "registry_hash": "",
         "true_number": "0/31", "price": None, "synthetic": False,
         "flips_true_number": False, "lights_lit": 0}
    r["registry_hash"] = registry_digest(r)
    return r


def fix(r):
    r["registry_hash"] = registry_digest(r)
    return r


class T(unittest.TestCase):
    def test_ok(self):
        r = check_registry(reg())
        self.assertEqual(r["status"], "ok")
        self.assertFalse(r["flips_true_number"])
        self.assertIsNone(r["price"])

    def test_no_record(self):
        self.assertEqual(main([]), 1)

    def test_empty_invalid(self):
        r = reg(); r["drills"] = []
        self.assertEqual(check_registry(fix(r))["status"], "invalid")

    def test_uncovered_pending(self):
        r = check_registry(reg([drill(1, "roles")]))
        self.assertEqual(r["status"], "pending")
        self.assertEqual(len(r["uncovered_gates"]), 7)

    def test_failed_pending_not_uncovered_if_passed_elsewhere(self):
        ds = [drill(i + 1, g) for i, g in enumerate(GATES)] + [drill(9, "roles", "failed")]
        r = check_registry(reg(ds))
        self.assertEqual(r["status"], "pending")
        self.assertEqual(r["uncovered_gates"], [])

    def test_passed_needs_hash(self):
        ds = [drill(i + 1, g) for i, g in enumerate(GATES)]
        ds[0]["evidence_hash"] = None
        self.assertEqual(check_registry(reg(ds))["status"], "invalid")

    def test_failed_must_not_carry_hash(self):
        ds = [drill(i + 1, g) for i, g in enumerate(GATES)]
        ds[0] = drill(1, "roles", "failed")
        ds[0]["evidence_hash"] = "a" * 64
        self.assertEqual(check_registry(reg(ds))["status"], "invalid")

    def test_duplicate_hash(self):
        ds = [drill(i + 1, g) for i, g in enumerate(GATES)]
        ds[1]["evidence_hash"] = ds[0]["evidence_hash"]
        self.assertEqual(check_registry(reg(ds))["status"], "invalid")

    def test_stale_pending(self):
        ds = [drill(i + 1, g, drilled="2026-08-01T10:00:00+08:00") for i, g in enumerate(GATES)]
        r0 = reg(ds); r0["declared_counts"]["stale"] = 8
        r = check_registry(fix(r0))
        self.assertEqual(r["status"], "pending")
        self.assertEqual(len(r["stale_drills"]), 8)

    def test_pipeline_owner_rejected(self):
        ds = [drill(i + 1, g) for i, g in enumerate(GATES)]
        ds[0]["owner_seat"] = "junshi-pipeline"
        self.assertEqual(check_registry(reg(ds))["status"], "invalid")

    def test_answer_key_rejected(self):
        ds = [drill(i + 1, g) for i, g in enumerate(GATES)]
        ds[0]["contains_answer_key"] = True
        self.assertEqual(check_registry(reg(ds))["status"], "invalid")

    def test_bool_duration_rejected(self):
        ds = [drill(i + 1, g) for i, g in enumerate(GATES)]
        ds[0]["duration_minutes"] = True
        self.assertEqual(check_registry(reg(ds))["status"], "invalid")

    def test_counts_mismatch(self):
        r = reg(); r["declared_counts"]["passed"] = 7
        self.assertEqual(check_registry(fix(r))["status"], "invalid")

    def test_bool_count_rejected(self):
        r = reg(); r["declared_counts"]["total"] = True
        self.assertEqual(check_registry(fix(r))["status"], "invalid")

    def test_synthetic_rejected(self):
        r = reg(); r["synthetic"] = True
        self.assertEqual(check_registry(fix(r))["status"], "invalid")

    def test_price_and_flips_and_lights(self):
        for k, v in (("price", 1), ("flips_true_number", True), ("lights_lit", 1)):
            r = reg(); r[k] = v
            self.assertEqual(check_registry(fix(r))["status"], "invalid", k)

    def test_credential_field_rejected(self):
        r = reg(); r["drills"][0]["api_key"] = "x"
        res = check_registry(fix(r))
        self.assertEqual(res["status"], "invalid")
        self.assertNotIn("x", " ".join(res["errors"]).replace("mismatch", ""))

    def test_hash_tamper(self):
        r = reg(); r["drills"][0]["title"] = "tampered title here"
        self.assertEqual(check_registry(r)["status"], "invalid")


if __name__ == "__main__":
    unittest.main()
