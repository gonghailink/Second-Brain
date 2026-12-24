import copy, hashlib, unittest
import junshi_sampling_check as m

GATES = ["roles", "seal", "questions", "rubric", "scoring",
         "judgement", "light", "registry"]


def h(n):
    return hashlib.sha256(str(n).encode()).hexdigest()


def sample(i, gate, **kw):
    s = {"sample_id": f"junshi-sample-{i}", "gate": gate,
         "status": "sealed", "frame_hash": h(f"f{i}"),
         "seed_hash": h(f"s{i}"), "frame_size": 100,
         "sample_size": 20,
         "strata": [{"stratum": "core", "quota": 12},
                    {"stratum": "edge", "quota": 8}],
         "drawn_by": "sentinel",
         "drawn_at": "2026-12-24T20:00:00+08:00",
         "note": None, "contains_answer_key": False,
         "contains_sealed_content": False}
    s.update(kw)
    return s


def reg(samples=None):
    if samples is None:
        samples = [sample(i + 1, g) for i, g in enumerate(GATES)]
    counts = {"total": len(samples),
              "sealed": sum(s["status"] == "sealed" for s in samples),
              "draft": sum(s["status"] == "draft" for s in samples),
              "void": sum(s["status"] == "void" for s in samples),
              "uncovered": len(set(GATES) - {
                  s["gate"] for s in samples
                  if s["status"] == "sealed"})}
    r = {"set_id": "junshi-blind-v2-sampling-1",
         "registry_id": "sampling-reg-1",
         "declared_at": "2026-12-24T21:00:00+08:00",
         "declared_by": "deeprhys-chair", "samples": samples,
         "declared_counts": counts, "registry_hash": "",
         "true_number": "0/31", "price": None, "synthetic": False,
         "flips_true_number": False, "lights_lit": 0}
    r["registry_hash"] = m.registry_digest(r)
    return r


def fix(r):
    r["registry_hash"] = m.registry_digest(r)
    return r


class T(unittest.TestCase):
    def test_valid(self):
        r = m.check_registry(reg())
        self.assertEqual(r["status"], "valid", r["errors"])
        self.assertFalse(r["flips_true_number"])
        self.assertEqual(r["true_number"], "0/31")

    def test_empty(self):
        r = reg([])
        self.assertEqual(m.check_registry(r)["status"], "invalid")

    def test_missing_gate_pending(self):
        samples = [sample(i + 1, g)
                   for i, g in enumerate(GATES[:-1])]
        r = m.check_registry(reg(samples))
        self.assertEqual(r["status"], "pending")
        self.assertEqual(r["uncovered_gates"], ["registry"])

    def test_quota_sum_mismatch(self):
        samples = [sample(i + 1, g) for i, g in enumerate(GATES)]
        samples[0]["strata"][0]["quota"] = 11
        r = m.check_registry(reg(samples))
        self.assertEqual(r["status"], "invalid")

    def test_sample_exceeds_frame(self):
        samples = [sample(i + 1, g) for i, g in enumerate(GATES)]
        samples[0]["sample_size"] = 101
        samples[0]["strata"] = [{"stratum": "core", "quota": 101}]
        self.assertEqual(m.check_registry(reg(samples))["status"],
                         "invalid")

    def test_seed_reuse(self):
        samples = [sample(i + 1, g) for i, g in enumerate(GATES)]
        samples[1]["seed_hash"] = samples[0]["seed_hash"]
        self.assertEqual(m.check_registry(reg(samples))["status"],
                         "invalid")

    def test_bool_size(self):
        samples = [sample(i + 1, g) for i, g in enumerate(GATES)]
        samples[0]["frame_size"] = True
        self.assertEqual(m.check_registry(reg(samples))["status"],
                         "invalid")

    def test_draft_pending_needs_note(self):
        samples = [sample(i + 1, g) for i, g in enumerate(GATES)]
        samples.append(sample(9, "roles", status="draft",
                              note="抽样框待冻结确认"))
        self.assertEqual(m.check_registry(reg(samples))["status"],
                         "pending")
        samples[-1]["note"] = None
        self.assertEqual(m.check_registry(reg(samples))["status"],
                         "invalid")

    def test_sealed_note_rejected(self):
        samples = [sample(i + 1, g) for i, g in enumerate(GATES)]
        samples[0]["note"] = "不该有备注说明"
        self.assertEqual(m.check_registry(reg(samples))["status"],
                         "invalid")

    def test_answer_key_flag(self):
        samples = [sample(i + 1, g) for i, g in enumerate(GATES)]
        samples[0]["contains_answer_key"] = True
        self.assertEqual(m.check_registry(reg(samples))["status"],
                         "invalid")

    def test_cred_field(self):
        r = reg()
        r["samples"][0]["seed_value"] = "x"
        fix(r)
        out = m.check_registry(r)
        self.assertEqual(out["status"], "invalid")
        self.assertNotIn('"x"', str(out["errors"]))

    def test_counts_mismatch(self):
        r = reg()
        r["declared_counts"]["sealed"] = 7
        fix(r)
        self.assertEqual(m.check_registry(r)["status"], "invalid")

    def test_hash_tamper(self):
        r = reg()
        r["samples"][0]["sample_size"] = 19
        self.assertEqual(m.check_registry(r)["status"], "invalid")

    def test_flips_claim(self):
        r = reg()
        r["flips_true_number"] = True
        fix(r)
        self.assertEqual(m.check_registry(r)["status"], "invalid")

    def test_price_nonnull(self):
        r = reg()
        r["price"] = 10
        fix(r)
        self.assertEqual(m.check_registry(r)["status"], "invalid")

    def test_drawn_after_declared(self):
        samples = [sample(i + 1, g) for i, g in enumerate(GATES)]
        samples[-1]["drawn_at"] = "2026-12-24T22:00:00+08:00"
        self.assertEqual(m.check_registry(reg(samples))["status"],
                         "invalid")

    def test_dup_stratum(self):
        samples = [sample(i + 1, g) for i, g in enumerate(GATES)]
        samples[0]["strata"][1]["stratum"] = "core"
        self.assertEqual(m.check_registry(reg(samples))["status"],
                         "invalid")

    def test_main_noarg(self):
        self.assertEqual(m.main([]), 1)


if __name__ == "__main__":
    unittest.main()
