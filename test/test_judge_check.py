import copy, unittest
import judge_check as jc

HASH = "a" * 64

def good(totals=None):
    totals = totals or [80] * 10
    per_q, counts = {}, {"pass": 0, "fail": 0, "pending": 0}
    for i, t in enumerate(totals, 1):
        result = "过" if t >= 70 else "不过"
        per_q[f"Q{i}"] = {"total": t, "result": result}
        counts["pass" if result == "过" else "fail"] += 1
    return {"set_id": "junshi-blind-v2", "judge": "deeprhys-chair",
            "judged_at": "2026-12-24T18:00:00+08:00", "scores_hash": HASH,
            "per_question_pass": 70, "set_pass_min": 7,
            "per_question": per_q, "counts": counts,
            "verdict": "过" if counts["pass"] >= 7 else "不过",
            "void_reason": None, "lights": False}

def scores(totals=None):
    totals = totals or [80] * 10
    return {"per_question": {f"Q{i}": {"total": t}
                             for i, t in enumerate(totals, 1)}}

class JudgeCheck(unittest.TestCase):
    def test_no_judgement_holds(self):
        r = jc.validate(None)
        self.assertEqual(r["status"], "HOLD_NOT_JUDGED")
        self.assertEqual(r["true_number"], "0/31")
        self.assertIsNone(r["price"])
        self.assertFalse(r["lights"])

    def test_good_pass_valid_with_scores(self):
        r = jc.validate(good(), scores())
        self.assertEqual(r["status"], "VALID", r["errors"])
        self.assertEqual(r["verdict"], "过")
        self.assertEqual(r["counts"], {"pass": 10, "fail": 0, "pending": 0})

    def test_boundary_70_passes_69_fails(self):
        totals = [70] * 7 + [69] * 3
        r = jc.validate(good(totals), scores(totals))
        self.assertEqual(r["status"], "VALID", r["errors"])
        self.assertEqual(r["counts"]["pass"], 7)

    def test_high_mean_cannot_mask_pass_shortfall(self):
        # 6 题满分 + 4 题 69: 均分高但过线 6<7, 判过即错
        j = good([100] * 6 + [69] * 4)
        j["verdict"] = "过"
        r = jc.validate(j)
        self.assertEqual(r["status"], "INVALID")
        self.assertTrue(any("inconsistent" in e for e in r["errors"]))

    def test_missing_question_pending_not_pass(self):
        j = good()
        j["per_question"]["Q10"] = {"missing": True, "total": 0, "result": "待补"}
        j["counts"] = {"pass": 9, "fail": 0, "pending": 1}
        j["verdict"] = "待补"
        j["verdict_reason"] = "Q10 missing"
        s = scores(); s["per_question"]["Q10"] = {"missing": True, "total": 0}
        r = jc.validate(j, s)
        self.assertEqual(r["status"], "VALID", r["errors"])
        j["verdict"] = "过"  # 缺题不许折算冒充 PASS
        self.assertEqual(jc.validate(j, s)["status"], "INVALID")

    def test_void_forces_fail_with_reason(self):
        j = good()
        j["void_reason"] = "hash_mismatch"
        j["verdict"] = "不过"
        j["verdict_reason"] = "scores hash mismatch, set void, open v3"
        self.assertEqual(jc.validate(j)["status"], "VALID")
        j["verdict"] = "过"
        self.assertEqual(jc.validate(j)["status"], "INVALID")

    def test_threshold_change_rejected(self):
        j = good(); j["per_question_pass"] = 60
        r = jc.validate(j)
        self.assertTrue(any("sealed 70" in e for e in r["errors"]))
        j = good(); j["set_pass_min"] = 5
        self.assertEqual(jc.validate(j)["status"], "INVALID")

    def test_counts_and_scores_mismatch_rejected(self):
        j = good(); j["counts"]["pass"] = 9
        self.assertEqual(jc.validate(j)["status"], "INVALID")
        j = good(); j["per_question"]["Q1"]["total"] = 90
        r = jc.validate(j, scores())
        self.assertTrue(any("scores total" in e for e in r["errors"]))

    def test_lights_and_judge_and_hash_gates(self):
        j = good(); j["lights"] = True
        self.assertEqual(jc.validate(j)["status"], "INVALID")
        j = good(); j["judge"] = "liudi-seat"
        self.assertEqual(jc.validate(j)["status"], "INVALID")
        j = good(); j["scores_hash"] = "XYZ"
        self.assertEqual(jc.validate(j)["status"], "INVALID")

    def test_timing_timezone_and_merge_rejected(self):
        j = good(); j["judged_at"] = "2026-12-24T18:00:00"
        self.assertEqual(jc.validate(j)["status"], "INVALID")
        s = scores(); s["scored_at"] = "2026-12-24T18:00:00+08:00"
        r = jc.validate(good(), s)
        self.assertTrue(any("must not merge" in e for e in r["errors"]))
        s["scored_at"] = "2026-12-24T19:00:00+08:00"
        self.assertEqual(jc.validate(good(), s)["status"], "INVALID")
        s["scored_at"] = "2026-12-24T17:00:00+08:00"
        self.assertEqual(jc.validate(good(), s)["status"], "VALID")

    def test_scores_hash_credential_price_template_rejected(self):
        self.assertEqual(jc.validate(good(), scores(), HASH)["status"], "VALID")
        r = jc.validate(good(), scores(), "b" * 64)
        self.assertTrue(any("scores file sha256" in e for e in r["errors"]))
        j = good(); j["nested"] = {"api_key": "should-not-echo"}
        r = jc.validate(j)
        self.assertEqual(r["status"], "INVALID")
        self.assertNotIn("should-not-echo", " ".join(r["errors"]))
        j = good(); j["price"] = 1
        self.assertEqual(jc.validate(j)["status"], "INVALID")
        j = good(); j["_template"] = True
        self.assertEqual(jc.validate(j)["status"], "INVALID")
        j = good(); j["true_number"] = "1/31"
        self.assertEqual(jc.validate(j)["status"], "INVALID")

    def test_cli_no_judgement_file_holds(self):
        # 仓内现无 judgement.json 实件 -> HOLD exit 1, 不预填
        self.assertEqual(jc.main([]), 1)

if __name__ == "__main__":
    unittest.main()
