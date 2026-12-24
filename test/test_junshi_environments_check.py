import copy, hashlib, unittest
import junshi_environments_check as m

GATES = ["roles", "seal", "questions", "rubric", "scoring", "judgement", "light", "registry"]

def env(i, gate, **kw):
    e = {"env_id": f"junshi-env-{i}", "gate": gate, "runtime": "python",
         "runtime_version": "3.12.4", "os": "linux", "sandbox": True,
         "network_off": True, "fs_readonly": True, "seed_policy": "fixed",
         "status": "active", "recorded_by": "liudi-seat",
         "verified_by": "deeprhys-chair",
         "recorded_at": f"2026-12-24T10:{i:02d}:00+08:00",
         "env_hash": hashlib.sha256(f"env-{i}".encode()).hexdigest(),
         "retired_reason": None,
         "contains_answer_key": False, "contains_sealed_content": False}
    e.update(kw)
    return e

def reg(envs, counts=None):
    if counts is None:
        counts = {"total": len(envs),
                  "active": sum(e["status"] == "active" for e in envs),
                  "retired": sum(e["status"] == "retired" for e in envs),
                  "proposed": sum(e["status"] == "proposed" for e in envs),
                  "uncovered": 0, "non_isolated": 0}
    r = {"set_id": "junshi-blind-v2", "registry_id": "junshi-blind-v2-environments-1",
         "declared_at": "2026-12-24T12:00:00+08:00", "declared_by": "deeprhys-chair",
         "environments": envs, "declared_counts": counts, "registry_hash": "",
         "true_number": "0/31", "price": None, "synthetic": False,
         "flips_true_number": False, "lights_lit": 0}
    r["registry_hash"] = m.registry_digest(r)
    return r

def full():
    return reg([env(i + 1, g) for i, g in enumerate(GATES)])

class T(unittest.TestCase):
    def test_valid_full(self):
        r = m.check_registry(full())
        self.assertEqual(r["status"], "valid", r["errors"])
        self.assertEqual(r["true_number"], "0/31")
        self.assertFalse(r["flips_true_number"])

    def test_empty_pending(self):
        r = m.check_registry(reg([], {"total": 0, "active": 0, "retired": 0,
                                      "proposed": 0, "uncovered": 8, "non_isolated": 0}))
        self.assertEqual(r["status"], "pending")
        self.assertIn("no_environment_record", r["errors"])

    def test_missing_gate_pending(self):
        envs = [env(i + 1, g) for i, g in enumerate(GATES[:-1])]
        c = {"total": 7, "active": 7, "retired": 0, "proposed": 0,
             "uncovered": 1, "non_isolated": 0}
        r = m.check_registry(reg(envs, c))
        self.assertEqual(r["status"], "pending")
        self.assertEqual(r["uncovered_gates"], ["registry"])

    def test_non_isolated_active_invalid(self):
        envs = [env(i + 1, g) for i, g in enumerate(GATES)]
        envs[0] = env(1, "roles", network_off=False)
        c = {"total": 8, "active": 8, "retired": 0, "proposed": 0,
             "uncovered": 1, "non_isolated": 1}
        r = m.check_registry(reg(envs, c))
        self.assertEqual(r["status"], "invalid")
        self.assertEqual(r["non_isolated_envs"], ["junshi-env-1"])

    def test_self_verified_invalid(self):
        envs = [env(i + 1, g) for i, g in enumerate(GATES)]
        envs[0] = env(1, "roles", verified_by="liudi-seat")
        self.assertEqual(m.check_registry(reg(envs))["status"], "invalid")

    def test_unpinned_version_invalid(self):
        envs = [env(i + 1, g) for i, g in enumerate(GATES)]
        envs[0] = env(1, "roles", runtime_version="latest")
        self.assertEqual(m.check_registry(reg(envs))["status"], "invalid")

    def test_duplicate_hash_invalid(self):
        envs = [env(i + 1, g) for i, g in enumerate(GATES)]
        envs[1] = env(2, "seal", env_hash=envs[0]["env_hash"])
        self.assertEqual(m.check_registry(reg(envs))["status"], "invalid")

    def test_duplicate_active_gate_invalid(self):
        envs = [env(i + 1, g) for i, g in enumerate(GATES)] + [env(9, "roles")]
        c = {"total": 9, "active": 9, "retired": 0, "proposed": 0,
             "uncovered": 0, "non_isolated": 0}
        self.assertEqual(m.check_registry(reg(envs, c))["status"], "invalid")

    def test_proposed_pending(self):
        envs = [env(i + 1, g) for i, g in enumerate(GATES)]
        envs.append(env(9, "roles", status="proposed", verified_by=None))
        c = {"total": 9, "active": 8, "retired": 0, "proposed": 1,
             "uncovered": 0, "non_isolated": 0}
        self.assertEqual(m.check_registry(reg(envs, c))["status"], "pending")

    def test_retired_needs_reason(self):
        envs = [env(i + 1, g) for i, g in enumerate(GATES)]
        envs.append(env(9, "roles", status="retired"))
        c = {"total": 9, "active": 8, "retired": 1, "proposed": 0,
             "uncovered": 0, "non_isolated": 0}
        self.assertEqual(m.check_registry(reg(envs, c))["status"], "invalid")

    def test_retired_with_reason_valid(self):
        envs = [env(i + 1, g) for i, g in enumerate(GATES)]
        envs.append(env(9, "roles", status="retired",
                        retired_reason="runtime upgraded, replaced by env-1"))
        c = {"total": 9, "active": 8, "retired": 1, "proposed": 0,
             "uncovered": 0, "non_isolated": 0}
        self.assertEqual(m.check_registry(reg(envs, c))["status"], "valid")

    def test_counts_mismatch_invalid(self):
        r = full()
        r["declared_counts"]["active"] = 7
        r["registry_hash"] = m.registry_digest(r)
        self.assertEqual(m.check_registry(r)["status"], "invalid")

    def test_hash_tamper_invalid(self):
        r = full()
        r["environments"][0]["runtime_version"] = "3.13.0"
        self.assertEqual(m.check_registry(r)["status"], "invalid")

    def test_credential_rejected_no_echo(self):
        r = full()
        r["environments"][0]["api_key"] = "should-not-echo"
        r["registry_hash"] = m.registry_digest(r)
        out = m.check_registry(r)
        self.assertEqual(out["status"], "invalid")
        self.assertNotIn("should-not-echo", str(out["errors"]))

    def test_synthetic_and_flips_rejected(self):
        for k, v in (("synthetic", True), ("flips_true_number", True),
                     ("lights_lit", 1), ("true_number", "1/31"), ("price", 1)):
            r = full(); r[k] = v; r["registry_hash"] = m.registry_digest(r)
            self.assertEqual(m.check_registry(r)["status"], "invalid", k)

    def test_sealed_content_forbidden(self):
        envs = [env(i + 1, g) for i, g in enumerate(GATES)]
        envs[0] = env(1, "roles", contains_sealed_content=True)
        self.assertEqual(m.check_registry(reg(envs))["status"], "invalid")

    def test_out_of_order_invalid(self):
        envs = [env(i + 1, g) for i, g in enumerate(GATES)]
        envs[1] = env(2, "seal", recorded_at="2026-12-24T09:00:00+08:00")
        self.assertEqual(m.check_registry(reg(envs))["status"], "invalid")

    def test_pipeline_recorder_invalid(self):
        envs = [env(i + 1, g) for i, g in enumerate(GATES)]
        envs[0] = env(1, "roles", recorded_by="junshi-pipeline")
        self.assertEqual(m.check_registry(reg(envs))["status"], "invalid")

    def test_bool_flag_required(self):
        envs = [env(i + 1, g) for i, g in enumerate(GATES)]
        envs[0] = env(1, "roles", sandbox=1)
        c = {"total": 8, "active": 8, "retired": 0, "proposed": 0,
             "uncovered": 1, "non_isolated": 1}
        self.assertEqual(m.check_registry(reg(envs, c))["status"], "invalid")

    def test_main_no_arg_hold(self):
        self.assertEqual(m.main([]), 1)

if __name__ == "__main__":
    unittest.main()
