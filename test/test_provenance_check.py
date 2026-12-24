import copy
import unittest

from provenance_check import check, main


def good():
    return {
        "checked_at": "2026-12-25T02:00:00+08:00",
        "workflow": "ci.yml",
        "entries": [{
            "artifact": "app.tar.gz",
            "subjects_total": 3,
            "subjects_with_digest": 3,
            "subjects_without_digest": 0,
            "declared_digest_rate_pct": 100.0,
            "declared_without_digest_rate_pct": 0.0,
            "max_subjects_without_digest": 0,
            "min_digest_rate_pct": 100,
            "baseline_min_digest_rate_pct": 100,
            "materials_total": 12,
            "materials_pinned": 12,
            "materials_unpinned": 0,
            "declared_material_pinned_rate_pct": 100.0,
            "max_unpinned_materials": 0,
            "fields_present": ["subject", "predicate_type",
                               "builder", "materials",
                               "invocation", "metadata"],
            "observed_at": "2026-12-25T00:00:00+08:00",
            "declared_age_hours": 2.0,
            "max_age_hours": 72,
        }],
        "declared_entry_count": 1,
        "declared_over_count": 0,
        "synthetic": False,
        "price": None,
    }


class ProvenanceCheckTest(unittest.TestCase):
    def test_good_valid(self):
        r = check(good())
        self.assertEqual(r["verdict"], "valid")
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])

    def test_subject_accounting_mismatch(self):
        d = good(); d["entries"][0]["subjects_with_digest"] = 2
        self.assertIn("entry0_subject_accounting_mismatch",
                      check(d)["errors"])

    def test_material_accounting_mismatch(self):
        d = good(); d["entries"][0]["materials_pinned"] = 11
        self.assertIn("entry0_material_accounting_mismatch",
                      check(d)["errors"])

    def test_zero_subjects_pending(self):
        d = good(); e = d["entries"][0]
        e.update(subjects_total=0, subjects_with_digest=0)
        self.assertIn("entry0_zero_subjects_no_evidence",
                      check(d)["pending"])

    def test_zero_materials_pending(self):
        d = good(); e = d["entries"][0]
        e.update(materials_total=0, materials_pinned=0)
        self.assertIn("entry0_zero_materials_no_evidence",
                      check(d)["pending"])

    def test_declared_rates_mismatch(self):
        for f in ("declared_digest_rate_pct",
                  "declared_without_digest_rate_pct",
                  "declared_material_pinned_rate_pct"):
            d = good(); d["entries"][0][f] = 99.0
            self.assertIn("entry0_%s_mismatch" % f,
                          check(d)["errors"], f)

    def test_without_digest_over_cap(self):
        d = good(); e = d["entries"][0]
        e.update(subjects_with_digest=2,
                 subjects_without_digest=1,
                 declared_digest_rate_pct=200.0 / 3,
                 declared_without_digest_rate_pct=100.0 / 3,
                 min_digest_rate_pct=90,
                 baseline_min_digest_rate_pct=90)
        d["declared_over_count"] = 1
        r = check(d)
        self.assertIn("entry0_without_digest_over_cap", r["pending"])
        self.assertEqual(r["over_count"], 1)

    def test_without_digest_cap_too_lax(self):
        d = good()
        d["entries"][0]["max_subjects_without_digest"] = 1
        self.assertIn("entry0_max_without_digest_too_lax",
                      check(d)["pending"])

    def test_unpinned_materials_over_cap(self):
        d = good(); e = d["entries"][0]
        e.update(materials_pinned=11, materials_unpinned=1,
                 declared_material_pinned_rate_pct=1100.0 / 12)
        d["declared_over_count"] = 1
        r = check(d)
        self.assertIn("entry0_unpinned_materials_over_cap",
                      r["pending"])
        self.assertEqual(r["over_count"], 1)

    def test_unpinned_materials_cap_too_lax(self):
        d = good(); d["entries"][0]["max_unpinned_materials"] = 2
        self.assertIn("entry0_max_unpinned_materials_too_lax",
                      check(d)["pending"])

    def test_digest_floor_too_lax_and_ratchet(self):
        d = good(); e = d["entries"][0]
        e.update(min_digest_rate_pct=80,
                 baseline_min_digest_rate_pct=100)
        p = check(d)["pending"]
        self.assertIn("entry0_min_digest_too_lax", p)
        self.assertIn("entry0_digest_ratchet_loosened", p)

    def test_required_fields_missing_over(self):
        d = good()
        d["entries"][0]["fields_present"] = ["subject", "builder"]
        d["declared_over_count"] = 1
        r = check(d)
        self.assertTrue(any(x.startswith(
            "entry0_required_fields_missing:materials")
            for x in r["pending"]))
        self.assertEqual(r["over_count"], 1)

    def test_fields_unknown_and_duplicate(self):
        d = good()
        d["entries"][0]["fields_present"] = [
            "subject", "subject", "made_up"]
        errs = check(d)["errors"]
        self.assertIn("entry0_fields_present_duplicate", errs)
        self.assertIn("entry0_fields_present_unknown", errs)

    def test_fields_empty_over(self):
        d = good(); d["entries"][0]["fields_present"] = []
        d["declared_over_count"] = 1
        r = check(d)
        self.assertIn("entry0_fields_present_empty", r["pending"])
        self.assertEqual(r["over_count"], 1)

    def test_duplicate_artifact(self):
        d = good()
        d["entries"].append(copy.deepcopy(d["entries"][0]))
        d["declared_entry_count"] = 2
        self.assertIn("entry1_artifact_duplicate",
                      check(d)["errors"])

    def test_bool_count_rejected(self):
        d = good(); d["entries"][0]["subjects_total"] = True
        self.assertIn("entry0_subjects_total_invalid",
                      check(d)["errors"])

    def test_synthetic_price_claims_rejected(self):
        d = good()
        d.update(synthetic=True, price=1, ci_green=True,
                 cancel_authorized=True)
        errs = check(d)["errors"]
        for x in ("synthetic_not_false", "price_not_null",
                  "ci_green_claimed", "cancel_authorized_claimed"):
            self.assertIn(x, errs)

    def test_credential_rejected_no_echo(self):
        d = good(); d["entries"][0]["provenance_token"] = "x"
        r = check(d)
        self.assertEqual(r["errors"], ["credential_field_present"])
        self.assertNotIn("x", str(r))

    def test_stale_and_age_mismatch(self):
        d = good(); e = d["entries"][0]
        e.update(observed_at="2026-12-20T02:00:00+08:00",
                 declared_age_hours=1.0)
        r = check(d)
        self.assertIn("entry0_declared_age_mismatch", r["errors"])

    def test_declared_counts_mismatch(self):
        d = good(); d.update(declared_entry_count=2,
                             declared_over_count=1)
        errs = check(d)["errors"]
        self.assertIn("declared_entry_count_mismatch", errs)
        self.assertIn("declared_over_count_mismatch", errs)

    def test_empty_entries_pending(self):
        d = good(); d.update(entries=[], declared_entry_count=0)
        self.assertIn("entries_empty_no_evidence",
                      check(d)["pending"])

    def test_dry_run_exit_1(self):
        self.assertEqual(main([]), 1)

    def test_no_network_imports(self):
        src = open("provenance_check.py").read()
        for bad in ("urllib", "requests", "socket", "subprocess"):
            self.assertNotIn("import " + bad, src)


if __name__ == "__main__":
    unittest.main()
