import hashlib, json, tempfile, unittest
from pathlib import Path
import registry_check as rc
import stage_check as sc


def good(to="seal"):
    i = sc.STAGE_NAMES.index(to)
    return {"set_id": "junshi-blind-v2",
            "stage_id": "junshi-blind-v2-stage-1",
            "from_stage": sc.STAGE_NAMES[i - 1] if i else None,
            "to_stage": to,
            "actor": sc.ACTORS[to],
            "claimed_at": "2026-12-24T20:00:00+08:00",
            "artifact_file": sc.STAGE_FILE[to],
            "artifact_hash": "b" * 64,
            "prev_artifact_hash": "a" * 64 if i else None,
            "prev_recorded_at":
                "2026-12-24T19:00:00+08:00" if i else None,
            "prerequisite_stages": sc.STAGE_NAMES[:i],
            "blockers": [],
            "true_number": "0/31", "price": None, "supersedes": None}


class StageCheck(unittest.TestCase):
    def test_no_claim_holds(self):
        r = sc.validate(None)
        self.assertEqual(r["status"], "HOLD_NOT_STAGED")
        self.assertEqual(r["missing"], 3)
        self.assertEqual(r["true_number"], "0/31")
        self.assertFalse(r["flips_true_number"])
        self.assertIsNone(r["price"])

    def test_stages_match_registry_no_drift(self):
        self.assertEqual(sc.STAGES, rc.STAGES)
        self.assertEqual(set(sc.ACTORS), set(sc.STAGE_NAMES))

    def test_good_single_step_valid_never_flips(self):
        r = sc.validate(good("seal"))
        self.assertEqual(r["status"], "VALID_STAGE", r["errors"])
        self.assertEqual(r["next_stage"], "dispatch")
        self.assertEqual(r["next_actor"], "deeprhys-chair")
        self.assertEqual(r["true_number"], "0/31")
        first = sc.validate(good("roles"))
        self.assertEqual(first["status"], "VALID_STAGE", first["errors"])
        last = sc.validate(good("lights"))
        self.assertEqual(last["status"], "VALID_STAGE", last["errors"])
        self.assertIsNone(last["next_stage"])

    def test_actor_fixed_per_stage_no_proxy(self):
        for to, wrong in (("questions", "deeprhys-chair"),
                          ("submit", "liudi-seat"),
                          ("seal", "junshi-pipeline"),
                          ("judgement", "liudi-seat")):
            g = good(to)
            g["actor"] = wrong
            self.assertEqual(sc.validate(g)["status"], "INVALID", to)
        self.assertEqual(sc.validate(good("questions"))["status"],
                         "VALID_STAGE")
        self.assertEqual(sc.validate(good("submit"))["status"],
                         "VALID_STAGE")

    def test_no_skip_backward_repeat_or_past_lights(self):
        g = good("seal")
        g["from_stage"] = "capability"  # 跳过 authoring_order/questions
        self.assertEqual(sc.validate(g)["status"], "INVALID")
        g = good("seal")
        g["to_stage"] = "questions"  # 倒退
        g["actor"] = sc.ACTORS["questions"]
        g["artifact_file"] = sc.STAGE_FILE["questions"]
        g["prerequisite_stages"] = sc.STAGE_NAMES[:3]
        self.assertEqual(sc.validate(g)["status"], "INVALID")
        g = good("seal")
        g["to_stage"] = "questions"
        g["from_stage"] = "questions"  # 原地重复
        self.assertEqual(sc.validate(g)["status"], "INVALID")
        g = good("lights")
        g["from_stage"] = "lights"
        self.assertEqual(sc.validate(g)["status"], "INVALID")
        g = good("seal")
        g["to_stage"] = "deployed"
        self.assertEqual(sc.validate(g)["status"], "INVALID")
        g = good("seal")
        del g["from_stage"]
        self.assertEqual(sc.validate(g)["status"], "INVALID")

    def test_prerequisite_and_file_fixed(self):
        g = good("seal")
        g["prerequisite_stages"] = ["roles", "capability"]
        self.assertEqual(sc.validate(g)["status"], "INVALID")
        g = good("seal")
        g["artifact_file"] = "SEAL.template.json"
        self.assertEqual(sc.validate(g)["status"], "INVALID")

    def test_hash_and_timing_strict(self):
        for mutate in (
                lambda g: g.update(artifact_hash="B" * 64),
                lambda g: g.update(artifact_hash="a" * 64),  # 与 prev 同
                lambda g: g.update(prev_artifact_hash=None),
                lambda g: g.update(prev_recorded_at=None),
                lambda g: g.update(
                    claimed_at="2026-12-24T19:00:00+08:00"),  # 与 prev 同秒
                lambda g: g.update(claimed_at="2026-12-24T20:00:00")):
            g = good("seal")
            mutate(g)
            self.assertEqual(sc.validate(g)["status"], "INVALID")
        g = good("roles")
        g["prev_artifact_hash"] = "a" * 64  # 首步不许有 prev
        self.assertEqual(sc.validate(g)["status"], "INVALID")

    def test_blockers_hold_not_advance_placeholder_invalid(self):
        g = good("roles")
        g["blockers"] = ["签名缺 5 闸: pipeline/Sentinel/chair_approval"]
        r = sc.validate(g)
        self.assertEqual(r["status"], "HOLD_BLOCKED")
        self.assertEqual(r["blocker_count"], 1)
        self.assertEqual(r["true_number"], "0/31")
        for bad in (["TODO"], ["待定"], [""], "none"):
            g = good("seal")
            g["blockers"] = bad
            self.assertEqual(sc.validate(g)["status"], "INVALID")

    def test_registry_frontier_cross_check(self):
        g = good("seal")
        prereq = sc.STAGE_NAMES[:4]
        self.assertEqual(sc.validate(g, prereq)["status"], "VALID_STAGE")
        dup = sc.validate(g, prereq + ["seal"])
        self.assertEqual(dup["status"], "INVALID")
        self.assertTrue(any("duplicate" in x for x in dup["errors"]))
        behind = sc.validate(g, ["roles"])
        self.assertEqual(behind["status"], "INVALID")
        self.assertEqual(sc.validate(good("roles"), [])["status"],
                         "VALID_STAGE")
        self.assertEqual(sc.validate(good("capability"), [])["status"],
                         "INVALID")

    def test_artifact_cross_check(self):
        raw = b'{"set_id":"junshi-blind-v2"}'
        art = {"sha256": hashlib.sha256(raw).hexdigest(),
               "bytes": len(raw)}
        g = good("seal")
        g["artifact_hash"] = art["sha256"]
        self.assertEqual(sc.validate(g, None, art)["status"],
                         "VALID_STAGE")
        self.assertEqual(sc.validate(good("seal"), None, art)["status"],
                         "INVALID")

    def test_template_synthetic_voided_price_lit(self):
        for mutate in (
                lambda g: g.update(_template=True),
                lambda g: g.update(synthetic=True),
                lambda g: g.update(voided=True),
                lambda g: g.update(price=1),
                lambda g: g.update(true_number="31/31"),
                lambda g: g.update(flips_true_number=True),
                lambda g: g.update(lit=True),
                lambda g: g.update(stage_id="stage-1"),
                lambda g: g.update(supersedes=g["stage_id"])):
            g = good("seal")
            mutate(g)
            self.assertEqual(sc.validate(g)["status"], "INVALID")

    def test_credential_field_rejected_not_echoed(self):
        g = good("seal")
        g["api_key"] = "should-not-echo"
        r = sc.validate(g)
        self.assertEqual(r["status"], "INVALID")
        self.assertNotIn("should-not-echo", json.dumps(r))

    def test_cli_exit_codes(self):
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            self.assertEqual(sc.main(["--stage",
                                      str(root / "STAGE.json")]), 1)
            g = good("roles")
            g["blockers"] = ["签名缺 5 闸未齐"]
            (root / "STAGE.json").write_text(json.dumps(g))
            self.assertEqual(sc.main(["--stage",
                                      str(root / "STAGE.json")]), 1)
            raw = b'{"set_id":"junshi-blind-v2"}'
            (root / "ROLES.json").write_bytes(raw)
            g = good("roles")
            g["artifact_hash"] = hashlib.sha256(raw).hexdigest()
            (root / "STAGE.json").write_text(json.dumps(g))
            self.assertEqual(sc.main(
                ["--stage", str(root / "STAGE.json"),
                 "--artifact", str(root / "ROLES.json")]), 0)
            (root / "STAGE.json").write_text("{broken")
            self.assertEqual(sc.main(["--stage",
                                      str(root / "STAGE.json")]), 2)


if __name__ == "__main__":
    unittest.main()
