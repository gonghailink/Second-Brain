import copy, json, unittest
from pathlib import Path
import blind_runner as br

ROOT = Path(__file__).resolve().parent.parent

def signed_roles():
    r = json.loads((ROOT/"ROLES.draft.json").read_text())
    r["roles"]["candidate"].update(registered_at="2026-12-24T18:00:00+08:00", isolation_attested=True)
    r["overlap_check"].update(pairwise_distinct=True, checked_by="sentinel",
                              checked_at="2026-12-24T18:01:00+08:00")
    r["chair_approval"].update(approved_by="deeprhys-chair",
                               approved_at="2026-12-24T18:02:00+08:00")
    return r

def issued():
    q = json.loads((ROOT/"questions.template.json").read_text())
    for item in q["questions"]:
        item.update(prompt=f"synthetic scenario {item['id']}", synthetic=True)
    return q

class BlindRunner(unittest.TestCase):
    def test_current_draft_holds_missing5(self):
        roles = json.loads((ROOT/"ROLES.draft.json").read_text())
        rep = br.run(roles, issued(), lambda q: "x")
        self.assertEqual(rep["status"], "HOLD_SIGNING_GATES")
        self.assertEqual(len(rep["missing_gates"]), 5)
        self.assertEqual(rep["answers"], [])

    def test_template_questions_hold(self):
        q = json.loads((ROOT/"questions.template.json").read_text())
        rep = br.run(signed_roles(), q, lambda x: "x")
        self.assertEqual(rep["status"], "HOLD_QUESTIONS")

    def test_collects_ten_not_scored(self):
        rep = br.run(signed_roles(), issued(), lambda q: f"ans {q['id']}")
        self.assertEqual(rep["status"], "COLLECTED_NOT_SCORED")
        self.assertEqual(rep["count"], 10)
        self.assertEqual(rep["true_number"], "0/31")
        self.assertIsNone(rep["price"])

    def test_rubric_leak_rejected(self):
        q = issued(); q["questions"][0]["criteria"] = "secret"
        rep = br.run(signed_roles(), q, lambda x: "x")
        self.assertEqual(rep["status"], "HOLD_QUESTIONS")

    def test_empty_answer_holds(self):
        rep = br.run(signed_roles(), issued(),
                     lambda q: "" if q["id"] == "Q3" else "x")
        self.assertEqual(rep["status"], "HOLD_EMPTY_ANSWER")
        self.assertEqual(len(rep["answers"]), 2)

    def test_layer_mismatch_rejected(self):
        q = issued(); q["questions"][9]["layer"] = "personal"
        self.assertTrue(br.validate_questions(q))

    def test_cli_dry_run_holds(self):
        self.assertEqual(br.main([]), 1)

if __name__ == "__main__":
    unittest.main()
