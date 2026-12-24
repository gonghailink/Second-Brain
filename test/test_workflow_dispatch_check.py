import copy
import json
import pathlib
import tempfile
import unittest

import workflow_dispatch_check as wd


def receipt():
    return {
        "checked_at": "2026-12-25T02:00:00+08:00",
        "workflow": "ci.yml",
        "entries": [{
            "target": "deploy",
            "inputs_total": 4, "typed_inputs": 3,
            "free_text_inputs": 1,
            "required_inputs": 2, "required_with_default": 0,
            "max_required_with_default": 0,
            "choice_inputs": 2, "choice_without_options": 0,
            "max_choice_without_options": 0,
            "secret_like_inputs": 0, "max_secret_like_inputs": 0,
            "declared_typed_rate_pct": 75.0,
            "declared_free_text_share_pct": 25.0,
            "min_typed_rate_pct": 50,
            "baseline_min_typed_rate_pct": 50,
            "max_free_text_share_pct": 50,
            "dispatch_permission": "write",
            "deploys": True, "environment_protected": True,
            "input_types_scanned": ["string", "choice", "boolean",
                                    "number", "environment"],
            "observed_at": "2026-12-25T00:00:00+08:00",
            "declared_age_hours": 2.0, "max_age_hours": 72,
        }],
        "declared_entry_count": 1, "declared_over_count": 0,
        "synthetic": False, "price": None,
    }


class WorkflowDispatchCheckTest(unittest.TestCase):
    def test_valid(self):
        r = wd.check(receipt())
        self.assertEqual(r["verdict"], "valid")
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])

    def test_accounting_mismatch(self):
        d = receipt(); d["entries"][0]["free_text_inputs"] = 2
        d["entries"][0]["declared_free_text_share_pct"] = 50.0
        self.assertIn("entry0_input_accounting_mismatch",
                      wd.check(d)["errors"])

    def test_zero_total(self):
        d = receipt(); e = d["entries"][0]
        e.update(inputs_total=0, typed_inputs=0, free_text_inputs=0,
                 required_inputs=0, choice_inputs=0)
        e["declared_typed_rate_pct"] = 0.0
        e["declared_free_text_share_pct"] = 0.0
        self.assertIn("entry0_inputs_total_zero", wd.check(d)["errors"])

    def test_bool_count_invalid(self):
        d = receipt(); d["entries"][0]["typed_inputs"] = True
        self.assertIn("entry0_typed_inputs_invalid",
                      wd.check(d)["errors"])

    def test_required_over_total(self):
        d = receipt(); d["entries"][0]["required_inputs"] = 5
        self.assertIn("entry0_required_over_total",
                      wd.check(d)["errors"])

    def test_choice_over_typed(self):
        d = receipt(); d["entries"][0]["choice_inputs"] = 4
        self.assertIn("entry0_choice_over_typed", wd.check(d)["errors"])

    def test_typed_rate_mismatch(self):
        d = receipt()
        d["entries"][0]["declared_typed_rate_pct"] = 100.0
        self.assertIn("entry0_declared_typed_rate_mismatch",
                      wd.check(d)["errors"])

    def test_free_text_share_mismatch(self):
        d = receipt()
        d["entries"][0]["declared_free_text_share_pct"] = 0.0
        self.assertIn("entry0_declared_free_text_share_mismatch",
                      wd.check(d)["errors"])

    def test_required_with_default_over_cap(self):
        d = receipt(); d["entries"][0]["required_with_default"] = 1
        d["declared_over_count"] = 1
        r = wd.check(d)
        self.assertIn("entry0_required_with_default_over_cap",
                      r["pending"])
        self.assertEqual(r["over_count"], 1)

    def test_choice_without_options_over_cap(self):
        d = receipt(); d["entries"][0]["choice_without_options"] = 1
        d["declared_over_count"] = 1
        self.assertIn("entry0_choice_without_options_over_cap",
                      wd.check(d)["pending"])

    def test_secret_like_over_cap(self):
        d = receipt(); d["entries"][0]["secret_like_inputs"] = 1
        d["declared_over_count"] = 1
        self.assertIn("entry0_secret_like_inputs_over_cap",
                      wd.check(d)["pending"])

    def test_zero_tolerance_cap_too_lax(self):
        d = receipt(); d["entries"][0]["max_secret_like_inputs"] = 1
        self.assertIn("entry0_max_secret_like_inputs_too_lax",
                      wd.check(d)["pending"])

    def test_typed_rate_under_floor(self):
        d = receipt(); e = d["entries"][0]
        e.update(typed_inputs=1, free_text_inputs=3, choice_inputs=1)
        e["declared_typed_rate_pct"] = 25.0
        e["declared_free_text_share_pct"] = 75.0
        d["declared_over_count"] = 1
        r = wd.check(d)
        self.assertIn("entry0_typed_rate_under_floor", r["pending"])
        self.assertIn("entry0_free_text_share_over_cap", r["pending"])

    def test_typed_floor_exact_passes(self):
        d = receipt(); e = d["entries"][0]
        e.update(typed_inputs=2, free_text_inputs=2)
        e["declared_typed_rate_pct"] = 50.0
        e["declared_free_text_share_pct"] = 50.0
        self.assertEqual(wd.check(d)["verdict"], "valid")

    def test_typed_floor_too_lax(self):
        d = receipt(); e = d["entries"][0]
        e["min_typed_rate_pct"] = 40
        e["baseline_min_typed_rate_pct"] = 40
        self.assertIn("entry0_min_typed_rate_too_lax",
                      wd.check(d)["pending"])

    def test_typed_ratchet_loosened(self):
        d = receipt()
        d["entries"][0]["baseline_min_typed_rate_pct"] = 75
        self.assertIn("entry0_typed_ratchet_loosened",
                      wd.check(d)["pending"])

    def test_free_text_cap_too_lax(self):
        d = receipt()
        d["entries"][0]["max_free_text_share_pct"] = 80
        self.assertIn("entry0_max_free_text_share_too_lax",
                      wd.check(d)["pending"])

    def test_dispatch_permission_too_open(self):
        d = receipt(); d["entries"][0]["dispatch_permission"] = "read"
        d["declared_over_count"] = 1
        self.assertIn("entry0_dispatch_permission_too_open",
                      wd.check(d)["pending"])

    def test_dispatch_permission_unknown(self):
        d = receipt()
        d["entries"][0]["dispatch_permission"] = "everyone"
        self.assertIn("entry0_dispatch_permission_invalid",
                      wd.check(d)["errors"])

    def test_dispatch_deploy_unprotected(self):
        d = receipt()
        d["entries"][0]["environment_protected"] = False
        d["declared_over_count"] = 1
        self.assertIn("entry0_dispatch_deploy_unprotected",
                      wd.check(d)["pending"])

    def test_non_deploy_unprotected_ok(self):
        d = receipt(); e = d["entries"][0]
        e["deploys"] = False
        e["environment_protected"] = False
        self.assertEqual(wd.check(d)["verdict"], "valid")

    def test_deploys_not_bool(self):
        d = receipt(); d["entries"][0]["deploys"] = "yes"
        self.assertIn("entry0_deploys_invalid", wd.check(d)["errors"])

    def test_scanned_unknown(self):
        d = receipt()
        d["entries"][0]["input_types_scanned"] = ["string", "file"]
        self.assertIn("entry0_input_types_scanned_unknown",
                      wd.check(d)["errors"])

    def test_scanned_duplicate(self):
        d = receipt()
        d["entries"][0]["input_types_scanned"] = ["choice", "choice"]
        self.assertIn("entry0_input_types_scanned_duplicate",
                      wd.check(d)["errors"])

    def test_scanned_empty(self):
        d = receipt(); d["entries"][0]["input_types_scanned"] = []
        self.assertIn("entry0_input_types_scanned_empty",
                      wd.check(d)["pending"])

    def test_duplicate_target(self):
        d = receipt()
        d["entries"].append(copy.deepcopy(d["entries"][0]))
        d["declared_entry_count"] = 2
        self.assertIn("entry1_target_duplicate", wd.check(d)["errors"])

    def test_empty_entries_pending(self):
        d = receipt(); d["entries"] = []
        d["declared_entry_count"] = 0
        r = wd.check(d)
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("entries_empty_no_evidence", r["pending"])

    def test_declared_counts_mismatch(self):
        d = receipt(); d["declared_over_count"] = 3
        self.assertIn("declared_over_count_mismatch",
                      wd.check(d)["errors"])

    def test_stale_observation(self):
        d = receipt(); e = d["entries"][0]
        e["observed_at"] = "2026-12-20T00:00:00+08:00"
        e["declared_age_hours"] = 122.0
        self.assertIn("entry0_observation_stale", wd.check(d)["pending"])

    def test_future_observation(self):
        d = receipt(); e = d["entries"][0]
        e["observed_at"] = "2026-12-25T03:00:00+08:00"
        e["declared_age_hours"] = -1.0
        self.assertIn("entry0_observed_in_future", wd.check(d)["errors"])

    def test_synthetic_and_price_and_claims(self):
        d = receipt(); d["synthetic"] = True
        self.assertIn("synthetic_not_false", wd.check(d)["errors"])
        d = receipt(); d["price"] = 15
        self.assertIn("price_not_null", wd.check(d)["errors"])
        d = receipt(); d["ci_green"] = True
        r = wd.check(d)
        self.assertIn("ci_green_claimed", r["errors"])
        self.assertFalse(r["ci_green"])
        d = receipt(); d["cancel_authorized"] = True
        r = wd.check(d)
        self.assertIn("cancel_authorized_claimed", r["errors"])
        self.assertFalse(r["cancel_authorized"])

    def test_credential_field_rejected(self):
        d = receipt(); d["entries"][0]["dispatch_token"] = "x"
        r = wd.check(d)
        self.assertEqual(r["verdict"], "invalid")
        self.assertIn("credential_field_present", r["errors"])
        self.assertNotIn("x", json.dumps(r))

    def test_main_dry_run_and_file(self):
        self.assertEqual(wd.main([]), 1)
        with tempfile.TemporaryDirectory() as td:
            path = pathlib.Path(td) / "r.json"
            path.write_text(json.dumps(receipt()))
            self.assertEqual(wd.main([str(path)]), 0)
            path.write_text("not json")
            self.assertEqual(wd.main([str(path)]), 2)

    def test_no_network_imports(self):
        src = pathlib.Path(wd.__file__).read_text()
        for banned in ("urllib", "requests", "socket", "subprocess"):
            self.assertNotIn("import " + banned, src)


if __name__ == "__main__":
    unittest.main()
