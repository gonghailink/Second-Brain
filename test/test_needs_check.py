import copy
import unittest

from needs_check import check, main


def good():
    return {
        "checked_at": "2026-12-24T21:44:41+08:00",
        "workflow_path": ".github/workflows/ci.yml",
        "jobs": {
            "build": {"outputs": ["version"]},
            "test": {"needs": "build",
                     "references": ["needs.build.outputs.version"]},
            "gate": {"needs": ["build", "test"],
                     "if": "always() && "
                           "needs.test.result == 'success'"},
        },
        "gate_jobs": ["gate"],
        "declared_job_count": 3,
        "declared_edge_count": 3,
        "declared_roots": ["build"],
        "declared_leaves": ["gate"],
        "declared_max_depth": 3,
        "synthetic": False,
        "price": None,
    }


class NeedsCheckTest(unittest.TestCase):
    def test_good_passes_gate_direct_needs_not_redundant(self):
        r = check(good())
        self.assertEqual(r["verdict"], "pass", r)
        self.assertTrue(r["needs_valid"])
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertEqual(r["topo_order"], ["build", "test", "gate"])

    def test_unknown_and_self_and_duplicate_needs(self):
        for needs, frag in ((["nope"], "needs_unknown"),
                            (["test"], "needs_self"),
                            (["build", "build"], "needs_duplicate")):
            r0 = good()
            r0["jobs"]["test"]["needs"] = needs
            r0["declared_edge_count"] = 2 + len(set(needs))
            r = check(r0)
            self.assertEqual(r["verdict"], "invalid")
            self.assertTrue(any(frag in e for e in r["errors"]), r)

    def test_cycle_detected(self):
        r0 = good()
        r0["jobs"]["build"]["needs"] = ["gate"]
        r0["declared_edge_count"] = 4
        r = check(r0)
        self.assertIn("needs_cycle_detected", r["errors"])
        self.assertEqual(set(r["cyclic_jobs"]),
                         {"build", "test", "gate"})
        self.assertIsNone(r["max_depth"])

    def test_reference_to_undeclared_need_rejected(self):
        r0 = good()
        r0["jobs"]["test"]["references"] = ["needs.gate.result"]
        r = check(r0)
        self.assertTrue(any("references_undeclared_need" in e
                            for e in r["errors"]))

    def test_reference_to_undeclared_output_rejected(self):
        r0 = good()
        r0["jobs"]["test"]["references"] = [
            "needs.build.outputs.missing"]
        r = check(r0)
        self.assertTrue(any("references_undeclared_output" in e
                            for e in r["errors"]))

    def test_wildcard_needs_without_needs_rejected(self):
        r0 = good()
        r0["jobs"]["build"]["references"] = ["needs.*.result"]
        r = check(r0)
        self.assertTrue(any("wildcard_needs_without_needs" in e
                            for e in r["errors"]))

    def test_unreachable_failure_condition_without_always(self):
        r0 = good()
        r0["jobs"]["gate"]["if"] = "needs.test.result == 'failure'"
        r = check(r0)
        self.assertTrue(any("unreachable_needs_result" in e
                            for e in r["errors"]))

    def test_gate_missing_dependency_named(self):
        r0 = good()
        r0["jobs"]["lint"] = {}
        r0["declared_job_count"] = 4
        r0["declared_roots"] = ["build", "lint"]
        r = check(r0)
        self.assertEqual(r["gate_missing_dependencies"],
                         {"gate": ["lint"]})
        self.assertEqual(r["verdict"], "invalid")

    def test_redundant_transitive_need_pending(self):
        r0 = good()
        r0["gate_jobs"] = []
        r = check(r0)
        self.assertEqual(r["verdict"], "pending")
        self.assertEqual(r["redundant_needs"], {"gate": ["build"]})

    def test_declared_counts_mismatch(self):
        r0 = good()
        r0["declared_edge_count"] = 99
        r = check(r0)
        self.assertIn("declared_edge_count_mismatch", r["errors"])

    def test_bad_job_id_and_path(self):
        r0 = good()
        r0["jobs"]["9bad"] = {}
        r0["workflow_path"] = "ci.yml"
        r = check(r0)
        self.assertTrue(any("job_id_invalid" in e
                            for e in r["errors"]))
        self.assertIn("workflow_path_shape_invalid", r["errors"])

    def test_synthetic_price_credential_rejected(self):
        for mutate in (
                lambda r: r.update(synthetic=True),
                lambda r: r.update(price=1),
                lambda r: r["jobs"]["build"].update(token="x")):
            r0 = good()
            mutate(r0)
            self.assertEqual(check(r0)["verdict"], "invalid")

    def test_empty_jobs_pending_not_pass(self):
        r0 = good()
        r0["jobs"] = {}
        r0["gate_jobs"] = []
        r0["declared_job_count"] = 0
        r0["declared_edge_count"] = 0
        r0.pop("declared_roots")
        r0.pop("declared_leaves")
        r0.pop("declared_max_depth")
        r = check(r0)
        self.assertEqual(r["verdict"], "pending")
        self.assertFalse(r["needs_valid"])

    def test_dry_run_exit_zero(self):
        self.assertEqual(main([]), 0)


if __name__ == "__main__":
    unittest.main()
