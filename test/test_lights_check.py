import copy, hashlib, json, tempfile, unittest
from pathlib import Path
import lights_check as lc

JH, RH = "a" * 64, "b" * 64


def good():
    return {"set_id": "junshi-blind-v2",
            "lights_id": "junshi-blind-v2-lights-1", "decision": "lit",
            "lit_by": "deeprhys-chair",
            "lit_at": "2026-12-24T20:00:00+08:00",
            "judgement": {"verdict": "过",
                          "judged_at": "2026-12-24T18:00:00+08:00",
                          "judgement_hash": JH,
                          "counts": {"pass": 8, "fail": 2, "pending": 0},
                          "void_reason": None},
            "pipeline_run": {"ran_by": "junshi-pipeline",
                             "seat_proxy": False,
                             "run_at": "2026-12-24T19:00:00+08:00",
                             "run_hash": RH, "synthetic": False},
            "capability_cells": ["P1", "G1", "L1"],
            "true_number_before": "0/31", "claimed_after": "3/31",
            "supersedes": None}


def judgement_file():
    per_q = {f"Q{i}": {"total": 80 if i <= 8 else 60,
                       "result": "过" if i <= 8 else "不过"}
             for i in range(1, 11)}
    return {"set_id": "junshi-blind-v2", "judge": "deeprhys-chair",
            "judged_at": "2026-12-24T18:00:00+08:00",
            "scores_hash": "c" * 64, "per_question_pass": 70,
            "set_pass_min": 7, "per_question": per_q,
            "counts": {"pass": 8, "fail": 2, "pending": 0},
            "verdict": "过", "void_reason": None, "lights": False}


class LightsCheck(unittest.TestCase):
    def test_no_registration_holds(self):
        r = lc.validate(None)
        self.assertEqual(r["status"], "HOLD_NOT_LIT")
        self.assertEqual(r["true_number"], "0/31")
        self.assertFalse(r["flips_true_number"])
        self.assertIsNone(r["price"])

    def test_good_lit_valid_but_never_flips(self):
        r = lc.validate(good())
        self.assertEqual(r["status"], "VALID_LIT", r["errors"])
        self.assertEqual(r["lit_cells"], 3)
        self.assertEqual(r["true_number"], "0/31")  # 入账须主席亲手
        self.assertFalse(r["flips_true_number"])

    def test_no_pass_no_lighting(self):
        for mutate in (
                lambda g: g["judgement"].update(verdict="不过"),
                lambda g: g["judgement"].update(verdict="待补"),
                lambda g: g["judgement"]["counts"].update(**{"pass": 6}),
                lambda g: g["judgement"]["counts"].update(pending=1),
                lambda g: g["judgement"].update(void_reason="hash_mismatch")):
            g = good(); mutate(g)
            self.assertEqual(lc.validate(g)["status"], "INVALID")

    def test_seat_proxy_must_not_light(self):
        g = good(); g["pipeline_run"]["seat_proxy"] = True
        self.assertEqual(lc.validate(g)["status"], "INVALID")
        g = good(); del g["pipeline_run"]["seat_proxy"]
        self.assertEqual(lc.validate(g)["status"], "INVALID")
        g = good(); g["pipeline_run"]["ran_by"] = "liudi-seat"
        self.assertEqual(lc.validate(g)["status"], "INVALID")

    def test_only_chair_lights_and_order(self):
        g = good(); g["lit_by"] = "junshi-pipeline"
        self.assertEqual(lc.validate(g)["status"], "INVALID")
        g = good(); g["lit_at"] = g["pipeline_run"]["run_at"]
        self.assertEqual(lc.validate(g)["status"], "INVALID")
        g = good(); g["pipeline_run"]["run_at"] = "2026-12-24T17:00:00+08:00"
        self.assertEqual(lc.validate(g)["status"], "INVALID")
        g = good(); g["lit_at"] = "2026-12-24T20:00:00"  # 无时区
        self.assertEqual(lc.validate(g)["status"], "INVALID")

    def test_cells_31_universe(self):
        self.assertEqual(len(lc.CELLS), 31)
        for cells, after in ((["P8"], "1/31"), (["P1", "P1"], "2/31"),
                             ([], "0/31"), (["Z1"], "1/31")):
            g = good(); g["capability_cells"] = cells
            g["claimed_after"] = after
            self.assertEqual(lc.validate(g)["status"], "INVALID", cells)

    def test_claimed_after_no_invented_flip(self):
        g = good(); g["claimed_after"] = "31/31"
        self.assertEqual(lc.validate(g)["status"], "INVALID")
        g = good(); g["true_number_before"] = "3/31"
        self.assertEqual(lc.validate(g)["status"], "INVALID")

    def test_not_lit_needs_reason_and_zero_cells(self):
        g = good(); g.update(decision="not_lit", capability_cells=[],
                             claimed_after="0/31", reason="管线真跑未稳")
        r = lc.validate(g)
        self.assertEqual(r["status"], "VALID_NOT_LIT", r["errors"])
        g["reason"] = "TODO"
        self.assertEqual(lc.validate(g)["status"], "INVALID")
        g = good(); g.update(decision="not_lit", reason="真理由")
        self.assertEqual(lc.validate(g)["status"], "INVALID")  # 还带格

    def test_hashes_distinct_and_shape(self):
        g = good(); g["pipeline_run"]["run_hash"] = JH
        self.assertEqual(lc.validate(g)["status"], "INVALID")
        g = good(); g["judgement"]["judgement_hash"] = "A" * 64
        self.assertEqual(lc.validate(g)["status"], "INVALID")

    def test_template_synthetic_credential_price(self):
        for mutate in (lambda g: g.update(_template=True),
                       lambda g: g.update(synthetic=True),
                       lambda g: g.update(price=1),
                       lambda g: g["pipeline_run"].update(api_key="x")):
            g = good(); mutate(g)
            r = lc.validate(g)
            self.assertEqual(r["status"], "INVALID")
            self.assertNotIn('"x"', json.dumps(r))

    def test_judgement_cross_check_and_drift(self):
        j = judgement_file()
        raw = json.dumps(j).encode()
        g = good()
        g["judgement"]["judgement_hash"] = hashlib.sha256(raw).hexdigest()
        r = lc.validate(g, j, hashlib.sha256(raw).hexdigest())
        self.assertEqual(r["status"], "VALID_LIT", r["errors"])
        g["judgement"]["counts"] = {"pass": 9, "fail": 1, "pending": 0}
        self.assertEqual(lc.validate(g, j)["status"], "INVALID")
        j2 = copy.deepcopy(j); j2["lights"] = True
        self.assertEqual(lc.validate(good(), j2)["status"], "INVALID")

    def test_cli_exit_codes(self):
        with tempfile.TemporaryDirectory() as d:
            missing = str(Path(d) / "LIGHTS.json")
            self.assertEqual(lc.main(["--lights", missing]), 1)
            p = Path(d) / "LIGHTS.json"
            p.write_text(json.dumps(good()))
            self.assertEqual(lc.main(["--lights", str(p)]), 0)
            p.write_text("{bad json")
            self.assertEqual(lc.main(["--lights", str(p)]), 2)


if __name__ == "__main__":
    unittest.main()
