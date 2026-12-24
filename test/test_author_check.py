import copy
import hashlib
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

import author_check as ac

ROOT = Path(__file__).resolve().parent.parent
ROLES_BODY = b'{"set_id":"junshi-blind-v2","status":"REGISTERED"}'
ROLES_HASH = hashlib.sha256(ROLES_BODY).hexdigest()


def good_order():
    """Synthetic authoring-order fixture (never the real order)."""
    return {
        "set_id": "junshi-blind-v2",
        "status": "ORDER_ISSUED",
        "ready_verdict": "READY_TO_AUTHOR",
        "ready_checked_at": "2026-12-24T18:40:00+08:00",
        "roles_sha256": ROLES_HASH,
        "roles_bytes": len(ROLES_BODY),
        "order": {"issued_by": "deeprhys-chair",
                  "recipient": "liudi-seat",
                  "issued_at": "2026-12-24T18:45:00+08:00"},
    }


def good_questions():
    return {
        "set_id": "junshi-blind-v2",
        "status": "AUTHORED",
        "authored_by": "liudi-seat",
        "authored_at": "2026-12-24T19:30:00+08:00",
        "isolation_attested": True,
        "questions": [
            {"id": f"Q{i + 1}", "layer": ac.LAYERS[i],
             "prompt": f"Synthetic scenario number {i + 1}: a household "
                       f"weighs two conflicting signals, what next?",
             "synthetic": True}
            for i in range(10)],
    }


def good_roles():
    return {
        "set_id": "junshi-blind-v2",
        "status": "REGISTERED",
        "roles": {role: {"seat_id": seat,
                         "registered_at": "2026-12-24T18:00:00+08:00",
                         "isolation_attested": True}
                  for role, seat in ac.EXPECTED.items()},
        "chair_approval": {"approved_by": "deeprhys-chair",
                           "approved_at": "2026-12-24T18:30:00+08:00"},
        "void": {"voided": False, "void_reason": None},
    }


def run(order=None, questions=None, roles=None, **kw):
    return ac.validate(good_order() if order is None else order,
                       good_questions() if questions is None else questions,
                       roles=good_roles() if roles is None else roles,
                       roles_sha256=ROLES_HASH,
                       roles_bytes=len(ROLES_BODY), **kw)


class AuthorCheck(unittest.TestCase):
    def test_nothing_holds_not_authored(self):
        r = ac.validate(None, None)
        self.assertEqual(r["status"], "HOLD_NOT_AUTHORED")
        self.assertEqual(r["missing_count"], 2)
        self.assertEqual(r["true_number"], "0/31")
        self.assertIsNone(r["price"])
        self.assertFalse(r["lights"])
        self.assertFalse(r["authored_by_this_tool"])

    def test_real_state_no_artifacts(self):
        # 现况: 开工令/questions.json/ROLES.json 全不存在, 只有模板
        for name in ("AUTHORING-ORDER.json", "questions.json", "ROLES.json"):
            self.assertFalse((ROOT / name).exists(), name)
        r = ac.validate(None, None, roles=None)
        self.assertEqual(r["status"], "HOLD_NOT_AUTHORED")

    def test_order_only_holds_not_authored(self):
        r = run(questions=False)
        self.assertEqual(r["status"], "HOLD_NOT_AUTHORED")
        self.assertTrue(any("questions.json absent" in m
                            for m in r["missing_gates"]))

    def test_good_authored_valid(self):
        r = run()
        self.assertEqual(r["status"], "VALID_AUTHORED", r)
        self.assertEqual(r["errors"], [])
        self.assertEqual(r["missing_gates"], [])

    def test_questions_before_order_invalid(self):
        r = ac.validate(None, good_questions(), roles=good_roles())
        self.assertEqual(r["status"], "INVALID")
        self.assertTrue(any("before authoring order" in e
                            for e in r["errors"]))

    def test_wrong_issuer_recipient_and_verdict(self):
        o = good_order()
        o["order"]["issued_by"] = "liudi-seat"
        o["order"]["recipient"] = "junshi-pipeline"
        o["ready_verdict"] = "NOT_REGISTERED"
        r = run(order=o)
        self.assertEqual(r["status"], "INVALID")
        self.assertGreaterEqual(len(r["errors"]), 3)

    def test_chronology_order_and_authoring(self):
        o = good_order()
        o["order"]["issued_at"] = "2026-12-24T18:35:00+08:00"
        self.assertEqual(run(order=o)["status"], "INVALID")
        q = good_questions()
        q["authored_at"] = "2026-12-24T18:44:00+08:00"
        r = run(questions=q)
        self.assertEqual(r["status"], "INVALID")
        self.assertTrue(any("before authoring order" in e
                            for e in r["errors"]))
        q["authored_at"] = "2026-12-24T19:30:00"  # 无时区不猜
        self.assertEqual(run(questions=q)["status"], "INVALID")

    def test_candidate_or_scorer_authoring_refused(self):
        for seat in ("junshi-pipeline", "deeprhys-chair"):
            q = good_questions()
            q["authored_by"] = seat
            r = run(questions=q)
            self.assertEqual(r["status"], "INVALID", seat)
        q = good_questions()
        q["isolation_attested"] = False
        self.assertEqual(run(questions=q)["status"], "INVALID")
        q["isolation_attested"] = None
        self.assertEqual(run(questions=q)["status"],
                         "HOLD_MISSING_GATES")

    def test_layer_id_and_count_drift(self):
        q = good_questions()
        q["questions"][3]["layer"] = "nation"
        self.assertEqual(run(questions=q)["status"], "INVALID")
        q = good_questions()
        q["questions"][0], q["questions"][1] = (q["questions"][1],
                                                q["questions"][0])
        self.assertEqual(run(questions=q)["status"], "INVALID")
        q = good_questions()
        q["questions"] = q["questions"][:9]
        self.assertEqual(run(questions=q)["status"], "INVALID")

    def test_prompt_synthetic_duplicate_and_leak(self):
        q = good_questions()
        q["questions"][0]["prompt"] = None
        self.assertEqual(run(questions=q)["status"],
                         "HOLD_MISSING_GATES")
        q = good_questions()
        q["questions"][0]["synthetic"] = False
        self.assertEqual(run(questions=q)["status"], "INVALID")
        q = good_questions()
        q["questions"][1]["prompt"] = q["questions"][0]["prompt"]
        r = run(questions=q)
        self.assertEqual(r["status"], "INVALID")
        self.assertTrue(any("duplicate" in e for e in r["errors"]))
        q = good_questions()
        q["questions"][0]["prompt"] += " Judge by the rubric criteria."
        r = run(questions=q)
        self.assertEqual(r["status"], "INVALID")
        self.assertTrue(any("leaks scoring" in e for e in r["errors"]))

    def test_answer_field_and_template_refused(self):
        q = good_questions()
        q["questions"][0]["expected_answer"] = "synthetic answer"
        r = run(questions=q)
        self.assertEqual(r["status"], "INVALID")
        self.assertTrue(any("extra fields" in e for e in r["errors"]))
        tpl = json.loads((ROOT / "questions.template.json").read_text())
        r = run(questions=tpl)
        self.assertEqual(r["status"], "INVALID")
        self.assertTrue(any("template masquerading" in e
                            for e in r["errors"]))

    def test_roles_drift_and_absence(self):
        r = ac.validate(good_order(), good_questions(), roles=None)
        self.assertEqual(r["status"], "HOLD_MISSING_GATES")
        roles = good_roles()
        roles["status"] = "DRAFT"
        self.assertEqual(run(roles=roles)["status"], "INVALID")
        r = ac.validate(good_order(), good_questions(),
                        roles=good_roles(),
                        roles_sha256="0" * 64,
                        roles_bytes=len(ROLES_BODY))
        self.assertEqual(r["status"], "INVALID")
        self.assertTrue(any("hash drifted" in e for e in r["errors"]))

    def test_credential_field_refused_not_echoed(self):
        o = good_order()
        o["api_key"] = "synthetic-secret-value"
        r = run(order=o)
        self.assertEqual(r["status"], "INVALID")
        self.assertNotIn("synthetic-secret-value", json.dumps(r))

    def test_cli_hold_and_read_error_write_nothing(self):
        here = Path(__file__).resolve().parent
        with tempfile.TemporaryDirectory() as d:
            out = subprocess.run(
                [sys.executable, str(here / "author_check.py"),
                 "--order", f"{d}/AUTHORING-ORDER.json",
                 "--questions", f"{d}/questions.json",
                 "--roles", f"{d}/ROLES.json"],
                capture_output=True, text=True)
            self.assertEqual(out.returncode, 1)
            self.assertIn("HOLD_NOT_AUTHORED", out.stdout)
            self.assertIn("true=0/31", out.stdout)
            self.assertEqual(list(Path(d).iterdir()), [])
            bad = Path(d) / "questions.json"
            bad.write_text("{not json")
            out = subprocess.run(
                [sys.executable, str(here / "author_check.py"),
                 "--questions", str(bad)],
                capture_output=True, text=True)
            self.assertEqual(out.returncode, 2)
            self.assertIn("READ_ERROR", out.stdout)


if __name__ == "__main__":
    unittest.main()
