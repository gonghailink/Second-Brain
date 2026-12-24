import unittest

from mask_check import check, main


def entry(**kw):
    e = {"job_id": "build", "step_id": "login",
         "source_kind": "secret_ref", "ref_name": "API_TOKEN",
         "mask_timing": "before_first_use", "multiline": False,
         "split_lines_masked": False, "echo_after_mask": False,
         "value_length": 32}
    e.update(kw)
    return e


def receipt(entries=None, **kw):
    entries = [entry()] if entries is None else entries
    r = {"checked_at": "2026-12-24T23:48:00+08:00",
         "workflow": "ci.yml", "entries": entries,
         "declared_entry_count": len(entries),
         "declared_secret_ref_count": sum(
             1 for e in entries if isinstance(e, dict)
             and e.get("source_kind") == "secret_ref"),
         "synthetic": False, "price": None}
    r.update(kw)
    return r


class MaskCheckTest(unittest.TestCase):
    def test_ok(self):
        r = check(receipt())
        self.assertEqual(r["verdict"], "ok")
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])

    def test_generated_ref_ok(self):
        e = entry(source_kind="generated_ref", ref_name="session-id")
        self.assertEqual(check(receipt([e]))["verdict"], "ok")

    def test_literal_invalid(self):
        r = check(receipt([entry(source_kind="literal")]))
        self.assertEqual(r["verdict"], "invalid")
        self.assertIn("entry[0]_literal_mask_value_in_workflow", r["errors"])

    def test_after_use_invalid(self):
        r = check(receipt([entry(mask_timing="after_use")]))
        self.assertIn("entry[0]_masked_after_first_use_already_leaked",
                      r["errors"])

    def test_unknown_timing_pending(self):
        r = check(receipt([entry(mask_timing="unknown")]))
        self.assertEqual(r["verdict"], "pending")

    def test_multiline_not_split_pending(self):
        r = check(receipt([entry(multiline=True)]))
        self.assertIn("entry[0]_multiline_not_split_masked", r["pending"])

    def test_multiline_split_ok(self):
        e = entry(multiline=True, split_lines_masked=True)
        self.assertEqual(check(receipt([e]))["verdict"], "ok")

    def test_short_value_pending(self):
        r = check(receipt([entry(value_length=3)]))
        self.assertIn("entry[0]_value_too_short_to_mask", r["pending"])

    def test_bool_length_invalid(self):
        r = check(receipt([entry(value_length=True)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_echo_after_mask_pending(self):
        r = check(receipt([entry(echo_after_mask=True)]))
        self.assertIn("entry[0]_echo_after_mask", r["pending"])

    def test_expression_ref_pending(self):
        r = check(receipt([entry(ref_name="${{ secrets.X }}")]))
        self.assertIn("entry[0]_ref_is_expression_unaudited", r["pending"])

    def test_bad_ref_invalid(self):
        r = check(receipt([entry(ref_name="has space")]))
        self.assertEqual(r["verdict"], "invalid")

    def test_duplicate_invalid(self):
        r = check(receipt([entry(), entry()]))
        self.assertIn("entry[1]_duplicate_mask_entry", r["errors"])

    def test_empty_pending(self):
        r = check(receipt([]))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("no_mask_entries", r["pending"])

    def test_count_mismatch(self):
        r = check(receipt(declared_entry_count=9))
        self.assertIn("declared_entry_count_mismatch", r["errors"])

    def test_secret_count_mismatch(self):
        r = check(receipt(declared_secret_ref_count=0))
        self.assertIn("declared_secret_ref_count_mismatch", r["errors"])

    def test_credential_field_rejected(self):
        e = entry()
        e["mask_value"] = "x"
        r = check(receipt([e]))
        self.assertEqual(r["errors"], ["credential_field_present"])

    def test_synthetic_and_claims_invalid(self):
        r = check(receipt(synthetic=True, ci_green=True,
                          cancel_authorized=True, price=1))
        self.assertEqual(r["verdict"], "invalid")
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])

    def test_dry_run(self):
        self.assertEqual(main([]), 1)


if __name__ == "__main__":
    unittest.main()
