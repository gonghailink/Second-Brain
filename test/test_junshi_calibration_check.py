import hashlib, unittest
from junshi_calibration_check import check_registry, registry_digest, main

GATES = ["roles", "seal", "questions", "rubric", "scoring", "judgement", "light", "registry"]


def cal(i, gate, dev=100, tol=500, sample=20, at="2026-12-20T10:00:00+08:00"):
    return {"calibration_id": f"junshi-calibration-{i}", "gate": gate,
            "title": f"{gate} gate anchor calibration", "calibrator_seat": "sentinel",
            "calibrated_at": at,
            "anchor_set_hash": hashlib.sha256(f"anchor-{i}".encode()).hexdigest(),
            "sample_size": sample, "tolerance_bps": tol, "deviation_bps": dev,
            "outcome": "aligned" if dev <= tol else "drifted",
            "notes": "anchor deviation measured and recorded",
            "evidence_hash": hashlib.sha256(f"ev-{i}".encode()).hexdigest(),
            "contains_answer_key": False, "contains_sealed_content": False}


def reg(cals=None):
    if cals is None:
        cals = [cal(i + 1, g) for i, g in enumerate(GATES)]
    aligned_ok = {c["gate"] for c in cals
                  if c["outcome"] == "aligned" and c["sample_size"] >= 10}
    counts = {"total": len(cals),
              "aligned": sum(1 for c in cals if c["outcome"] == "aligned"),
              "drifted": sum(1 for c in cals if c["outcome"] == "drifted"),
              "uncovered": len(set(GATES) - aligned_ok),
              "stale": 0,
              "small_sample": sum(1 for c in cals if c["sample_size"] < 10)}
    r = {"set_id": "junshi-blind-v2", "registry_id": "junshi-blind-v2-calibrations-1",
         "declared_at": "2026-12-24T10:00:00+08:00", "declared_by": "deeprhys-chair",
         "calibrations": cals, "declared_counts": counts, "registry_hash": "",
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
        self.assertEqual(r["true_number"], "0/31")

    def test_no_record(self):
        self.assertEqual(main([]), 1)

    def test_empty_invalid(self):
        r = reg(); r["calibrations"] = []
        self.assertEqual(check_registry(fix(r))["status"], "invalid")

    def test_uncovered_pending(self):
        r = check_registry(reg([cal(1, "roles")]))
        self.assertEqual(r["status"], "pending")
        self.assertEqual(len(r["uncovered_gates"]), 7)

    def test_drifted_pending_not_hidden(self):
        cs = [cal(i + 1, g) for i, g in enumerate(GATES)] + [cal(9, "scoring", dev=900)]
        r = check_registry(reg(cs))
        self.assertEqual(r["status"], "pending")
        self.assertEqual(r["uncovered_gates"], [])

    def test_outcome_must_match_derived(self):
        cs = [cal(i + 1, g) for i, g in enumerate(GATES)]
        cs[0]["deviation_bps"] = 900  # drifted, still declared aligned
        self.assertEqual(check_registry(reg(cs))["status"], "invalid")

    def test_aligned_must_not_be_labelled_drifted(self):
        cs = [cal(i + 1, g) for i, g in enumerate(GATES)]
        cs[0]["outcome"] = "drifted"
        r0 = reg(cs)
        self.assertEqual(check_registry(r0)["status"], "invalid")

    def test_small_sample_pending_and_uncovered(self):
        cs = [cal(i + 1, g, sample=5) for i, g in enumerate(GATES)]
        r = check_registry(reg(cs))
        self.assertEqual(r["status"], "pending")
        self.assertEqual(len(r["small_sample_calibrations"]), 8)
        self.assertEqual(len(r["uncovered_gates"]), 8)

    def test_stale_pending(self):
        cs = [cal(i + 1, g, at="2026-09-01T10:00:00+08:00") for i, g in enumerate(GATES)]
        r0 = reg(cs); r0["declared_counts"]["stale"] = 8
        r = check_registry(fix(r0))
        self.assertEqual(r["status"], "pending")
        self.assertEqual(len(r["stale_calibrations"]), 8)

    def test_tolerance_bounds(self):
        for tol in (0, 5001, True):
            cs = [cal(i + 1, g) for i, g in enumerate(GATES)]
            cs[0]["tolerance_bps"] = tol
            self.assertEqual(check_registry(reg(cs))["status"], "invalid", tol)

    def test_bool_sample_rejected(self):
        cs = [cal(i + 1, g) for i, g in enumerate(GATES)]
        cs[0]["sample_size"] = True
        self.assertEqual(check_registry(reg(cs))["status"], "invalid")

    def test_duplicate_anchor_same_gate(self):
        cs = [cal(i + 1, g) for i, g in enumerate(GATES)] + [cal(9, "roles")]
        cs[8]["anchor_set_hash"] = cs[0]["anchor_set_hash"]
        self.assertEqual(check_registry(reg(cs))["status"], "invalid")

    def test_pipeline_calibrator_rejected(self):
        cs = [cal(i + 1, g) for i, g in enumerate(GATES)]
        cs[0]["calibrator_seat"] = "junshi-pipeline"
        self.assertEqual(check_registry(reg(cs))["status"], "invalid")

    def test_sealed_content_rejected(self):
        cs = [cal(i + 1, g) for i, g in enumerate(GATES)]
        cs[0]["contains_sealed_content"] = True
        self.assertEqual(check_registry(reg(cs))["status"], "invalid")

    def test_counts_mismatch(self):
        r = reg(); r["declared_counts"]["aligned"] = 7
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

    def test_credential_field_rejected_no_echo(self):
        r = reg(); r["calibrations"][0]["api_key"] = "sekretvalue"
        res = check_registry(fix(r))
        self.assertEqual(res["status"], "invalid")
        self.assertNotIn("sekretvalue", " ".join(res["errors"]))

    def test_hash_tamper(self):
        r = reg(); r["calibrations"][0]["deviation_bps"] = 200
        self.assertEqual(check_registry(r)["status"], "invalid")


if __name__ == "__main__":
    unittest.main()
