#!/usr/bin/env python3
import copy
import hashlib
import unittest

from method_check import check_methods, register_digest, main


def h(text):
    return hashlib.sha256(text.encode()).hexdigest()


def method(mid, stage, approach, ikind, okind, **over):
    m = {
        "method_id": mid, "stage": stage, "approach": approach,
        "input_kind": ikind, "output_kind": okind,
        "version": "1.0.0",
        "parameters_sha256": h("params-" + mid),
        "model_version_sha256": None, "temperature": None,
        "seed_policy": "not_applicable", "rubric_sha256": None,
        "final_decider": "rule", "replayable": True,
        "limitations_sha256": h("limits-" + mid),
        "failure_modes": ["silent_miss"],
        "owner": "liudi-seat", "reviewed_by": "sentinel",
        "registered_at": "2026-12-01T00:00:00+08:00",
        "last_reviewed_at": "2026-12-20T00:00:00+08:00",
        "status": "active", "superseded_by": None,
    }
    m.update(over)
    return m


def model_method(mid, stage, ikind, okind, **over):
    base = {
        "model_version_sha256": h("model-" + mid),
        "temperature": 0, "seed_policy": "fixed_seed",
        "final_decider": "model",
    }
    base.update(over)
    return method(mid, stage, "model_assisted", ikind, okind,
                  **base)


def record(methods=None, **over):
    if methods is None:
        methods = [
            method("a-collect", "collection",
                   "deterministic_rule", "source_locator",
                   "document"),
            model_method("b-extract", "extraction", "document",
                         "claim_set"),
            method("c-adjudicate", "adjudication",
                   "human_review", "verdict_set", "decision",
                   rubric_sha256=h("rubric-c"),
                   final_decider="human", replayable=False),
        ]
    r = {
        "method_register_id": "semantic-method-register-1",
        "item": "semantic_contrast100",
        "compiled_by": "liudi-seat",
        "compiled_at": "2026-12-24T12:00:00+08:00",
        "verified_by": "sentinel",
        "verified_at": "2026-12-24T13:00:00+08:00",
        "declared_total_methods": len(methods),
        "declared_active_methods": sum(
            1 for m in methods if m["status"] == "active"),
        "declared_stages_covered": len(
            {m["stage"] for m in methods
             if m["status"] == "active"}),
        "expected_stages": ["collection", "extraction",
                            "adjudication"],
        "price": None, "methods": methods,
    }
    r.update(over)
    r["register_hash"] = register_digest(r)
    return r


class MethodCheckTest(unittest.TestCase):
    def test_valid(self):
        out = check_methods(record())
        self.assertEqual(out["verdict"], "methods_valid")
        self.assertFalse(out["flips_true_number"])
        self.assertEqual(out["true_number"], "0/68")
        self.assertEqual(out["contrast"], "0/100")
        self.assertIsNone(out["price"])

    def test_no_register_honest(self):
        self.assertEqual(check_methods(None)["verdict"],
                         "no_methods")

    def test_synthetic_never_counts(self):
        self.assertEqual(
            check_methods(record(synthetic=True))["verdict"],
            "synthetic_not_counted")

    def test_stage_io_mismatch_rejected(self):
        ms = record()["methods"]
        ms[0]["output_kind"] = "claim_set"
        self.assertEqual(check_methods(record(ms))["verdict"],
                         "invalid_methods")

    def test_deterministic_must_replay_no_model(self):
        ms = record()["methods"]
        ms[0]["replayable"] = False
        self.assertEqual(check_methods(record(ms))["verdict"],
                         "invalid_methods")
        ms = record()["methods"]
        ms[0]["model_version_sha256"] = h("sneaky")
        self.assertEqual(check_methods(record(ms))["verdict"],
                         "invalid_methods")

    def test_model_must_pin_version_and_temperature(self):
        ms = record()["methods"]
        ms[1]["model_version_sha256"] = None
        self.assertEqual(check_methods(record(ms))["verdict"],
                         "invalid_methods")
        ms = record()["methods"]
        ms[1]["temperature"] = None
        self.assertEqual(check_methods(record(ms))["verdict"],
                         "invalid_methods")
        ms = record()["methods"]
        ms[1]["temperature"] = 9
        self.assertEqual(check_methods(record(ms))["verdict"],
                         "invalid_methods")

    def test_seedless_cannot_claim_replayable(self):
        ms = record()["methods"]
        ms[1]["seed_policy"] = "seedless_declared"
        self.assertEqual(check_methods(record(ms))["verdict"],
                         "invalid_methods")
        ms[1]["replayable"] = False
        self.assertEqual(check_methods(record(ms))["verdict"],
                         "methods_valid")

    def test_adjudication_human_final_only(self):
        ms = record()["methods"]
        ms[2] = model_method("c-adjudicate", "adjudication",
                             "verdict_set", "decision",
                             rubric_sha256=h("rubric-c"))
        out = check_methods(record(ms))
        self.assertEqual(out["verdict"], "invalid_methods")
        self.assertTrue(any("human final decider" in e
                            for e in out["errors"]))

    def test_human_review_needs_rubric(self):
        ms = record()["methods"]
        ms[2]["rubric_sha256"] = None
        self.assertEqual(check_methods(record(ms))["verdict"],
                         "invalid_methods")

    def test_model_with_human_decider_is_hybrid(self):
        ms = record()["methods"]
        ms[1]["final_decider"] = "human"
        self.assertEqual(check_methods(record(ms))["verdict"],
                         "invalid_methods")
        ms[1]["approach"] = "hybrid"
        ms[1]["rubric_sha256"] = h("rubric-b")
        self.assertEqual(check_methods(record(ms))["verdict"],
                         "methods_valid")

    def test_duplicate_signature_rejected(self):
        ms = record()["methods"]
        dup = copy.deepcopy(ms[0])
        dup["method_id"] = "d-collect"
        ms.append(dup)
        ms.sort(key=lambda m: m["method_id"])
        out = check_methods(record(ms))
        self.assertEqual(out["verdict"], "invalid_methods")
        self.assertTrue(any("registered twice" in e
                            for e in out["errors"]))

    def test_accuracy_claim_forbidden(self):
        ms = record()["methods"]
        ms[1]["claimed_accuracy"] = 0.99
        self.assertEqual(check_methods(record(ms))["verdict"],
                         "invalid_methods")

    def test_missing_stage_is_gaps(self):
        ms = record()["methods"][:2]
        out = check_methods(record(ms))
        self.assertEqual(out["verdict"], "method_gaps")
        self.assertEqual(out["missing_expected_stages"],
                         ["adjudication"])

    def test_suspended_does_not_cover_stage(self):
        ms = record()["methods"]
        ms[2]["status"] = "suspended"
        self.assertEqual(check_methods(record(ms))["verdict"],
                         "method_gaps")

    def test_stale_review_is_gaps(self):
        ms = record()["methods"]
        ms[0]["registered_at"] = "2025-12-01T00:00:00+08:00"
        ms[0]["last_reviewed_at"] = "2026-01-01T00:00:00+08:00"
        out = check_methods(record(ms))
        self.assertEqual(out["verdict"], "method_gaps")
        self.assertEqual(out["stale_active_methods"],
                         ["a-collect"])

    def test_deprecated_chain_same_stage_active(self):
        ms = record()["methods"]
        ms.append(method("d-old-extract", "extraction",
                         "deterministic_rule", "document",
                         "claim_set", status="deprecated",
                         superseded_by="b-extract"))
        ms.sort(key=lambda m: m["method_id"])
        self.assertEqual(check_methods(record(ms))["verdict"],
                         "methods_valid")
        ms[-1]["superseded_by"] = "a-collect"
        self.assertEqual(check_methods(record(ms))["verdict"],
                         "invalid_methods")
        ms[-1]["superseded_by"] = "ghost"
        self.assertEqual(check_methods(record(ms))["verdict"],
                         "invalid_methods")

    def test_declared_and_hash_must_derive(self):
        self.assertEqual(
            check_methods(record(declared_active_methods=99))
            ["verdict"], "invalid_methods")
        r = record()
        r["methods"][0]["version"] = "2.0.0"
        out = check_methods(r)
        self.assertEqual(out["verdict"], "invalid_methods")
        self.assertTrue(any("register_hash" in e
                            for e in out["errors"]))

    def test_used_cross_check(self):
        r = record()
        self.assertEqual(
            check_methods(r, used_method_ids=["a-collect"])
            ["verdict"], "methods_valid")
        self.assertEqual(
            check_methods(r, used_method_ids=["ghost"])
            ["verdict"], "invalid_methods")
        ms = record()["methods"]
        ms[1]["status"] = "suspended"
        r2 = record(ms, expected_stages=["collection",
                                         "adjudication"])
        self.assertEqual(
            check_methods(r2, used_method_ids=["b-extract"])
            ["verdict"], "invalid_methods")

    def test_owner_not_reviewer_and_price_null(self):
        ms = record()["methods"]
        ms[0]["reviewed_by"] = "liudi-seat"
        self.assertEqual(check_methods(record(ms))["verdict"],
                         "invalid_methods")
        self.assertEqual(check_methods(record(price=1))["verdict"],
                         "invalid_methods")

    def test_failure_modes_and_limits_required(self):
        ms = record()["methods"]
        ms[0]["failure_modes"] = []
        self.assertEqual(check_methods(record(ms))["verdict"],
                         "invalid_methods")
        ms = record()["methods"]
        ms[0]["limitations_sha256"] = "none"
        self.assertEqual(check_methods(record(ms))["verdict"],
                         "invalid_methods")

    def test_main_no_args_exit_1(self):
        self.assertEqual(main([]), 1)


if __name__ == "__main__":
    unittest.main()
