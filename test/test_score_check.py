import copy, unittest
import score_check as sc

def good(total_per_q=80):
    # 每题五维按权重比例: 80 分 = 20/20/16/16/8
    dims = {"D1": 20, "D2": 20, "D3": 16, "D4": 16, "D5": 8}
    per_q = {}
    for i in range(1, 11):
        qid = f"Q{i}"
        per_q[qid] = {"total": total_per_q, "dimensions": {
            d: {"score": s, "basis": f"{qid} {d} basis", "quote": f"ans {qid}"}
            for d, s in dims.items()}}
    return {"set_id": "junshi-blind-v2", "scorer": "deeprhys-chair",
            "scored_at": "2026-12-24T18:00:00+08:00", "threshold": 70,
            "verdict": "过", "total": 80, "per_question": per_q}

def answers():
    return {"answers": [{"id": f"Q{i}", "answer": f"ans Q{i} full text"}
                        for i in range(1, 11)]}

class ScoreCheck(unittest.TestCase):
    def test_no_scores_holds(self):
        r = sc.validate(None)
        self.assertEqual(r["status"], "HOLD_NOT_SCORED")
        self.assertEqual(r["true_number"], "0/31")
        self.assertIsNone(r["price"])

    def test_good_valid_with_quotes(self):
        r = sc.validate(good(), answers())
        self.assertEqual(r["status"], "VALID", r["errors"])
        self.assertEqual(r["total"], 80)
        self.assertEqual(r["dimension_means"]["D1"], 20)

    def test_score_over_weight_rejected(self):
        s = good(); s["per_question"]["Q1"]["dimensions"]["D5"]["score"] = 11
        self.assertEqual(sc.validate(s)["status"], "INVALID")

    def test_total_arithmetic_rejected(self):
        s = good(); s["total"] = 99
        r = sc.validate(s)
        self.assertTrue(any("mean of ten" in e for e in r["errors"]))

    def test_verdict_threshold_inconsistent(self):
        s = good(); s["verdict"] = "不过"
        self.assertEqual(sc.validate(s)["status"], "INVALID")

    def test_threshold_changed_from_sealed(self):
        r = sc.validate(good(), sealed_threshold=60)
        self.assertTrue(any("threshold changed" in e for e in r["errors"]))

    def test_missing_question_zero_marked(self):
        s = good()
        s["per_question"]["Q10"] = {"missing": True, "total": 0}
        s["total"] = 72  # (80*9+0)/10
        r = sc.validate(s, answers())
        self.assertEqual(r["status"], "VALID", r["errors"])
        self.assertEqual(r["total"], 72)

    def test_quote_not_in_answer_rejected(self):
        s = good()
        s["per_question"]["Q2"]["dimensions"]["D1"]["quote"] = "fabricated"
        r = sc.validate(s, answers())
        self.assertTrue(any("quote not in answer" in e for e in r["errors"]))

    def test_basis_empty_and_wrong_scorer(self):
        s = good(); s["scorer"] = "liudi-seat"
        s["per_question"]["Q1"]["dimensions"]["D1"]["basis"] = " "
        r = sc.validate(s)
        self.assertGreaterEqual(len(r["errors"]), 2)

    def test_cli_no_scores_file_holds(self):
        # 仓内现无 scores.json 实件 -> HOLD exit 1, 不预填
        self.assertEqual(sc.main([]), 1)

if __name__ == "__main__":
    unittest.main()
