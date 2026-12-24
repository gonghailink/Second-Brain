import copy
import unittest

from inputs_check import check, main

BASE = {
    "checked_at": "2026-12-24T23:00:00+08:00",
    "workflow": "ci.yml",
    "entries": [
        {"name": "target", "source": "dispatch", "type": "choice",
         "required": True, "description_present": True,
         "default": None, "options": ["staging", "production"]},
        {"name": "dry_run", "source": "dispatch", "type": "boolean",
         "required": False, "description_present": True,
         "default": True, "options": None},
        {"name": "version", "source": "call", "type": "string",
         "required": True, "description_present": True,
         "default": None, "options": None},
    ],
    "declared_entry_count": 3, "declared_required_count": 2,
    "declared_choice_count": 1,
    "synthetic": False, "price": None,
}


def variant(entries, **kw):
    r = copy.deepcopy(BASE)
    r["entries"] = entries
    r["declared_entry_count"] = None
    r["declared_required_count"] = None
    r["declared_choice_count"] = None
    r.update(kw)
    return r


def entry(**kw):
    e = {"name": "target", "source": "dispatch", "type": "string",
         "required": False, "description_present": True,
         "default": None, "options": None}
    e.update(kw)
    return e


class InputsCheckTest(unittest.TestCase):
    def test_base_ok(self):
        r = check(copy.deepcopy(BASE))
        self.assertEqual(r["verdict"], "ok")
        self.assertEqual(r["choice_count"], 1)
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])

    def test_call_choice_invalid(self):
        r = check(variant([entry(source="call", type="choice",
                                 options=["a"])]))
        self.assertIn("type_invalid_for_call:target", r["errors"])

    def test_choice_without_options_and_bad_default(self):
        r = check(variant([entry(type="choice", options=None)]))
        self.assertIn("choice_without_options:target", r["errors"])
        r = check(variant([entry(type="choice", options=["a", "b"],
                                 default="c")]))
        self.assertIn("choice_default_not_in_options:target", r["errors"])
        r = check(variant([entry(type="choice", options=["a", "a"])]))
        self.assertIn("choice_options_duplicate:target", r["errors"])

    def test_options_on_non_choice_invalid(self):
        r = check(variant([entry(options=["a"])]))
        self.assertIn("options_on_non_choice:target", r["errors"])

    def test_required_with_default_pending(self):
        r = check(variant([entry(required=True, default="x")]))
        self.assertEqual(r["verdict"], "pending")
        self.assertTrue(any("required_with_default" in p
                            for p in r["pending"]))

    def test_default_type_mismatch(self):
        r = check(variant([entry(type="boolean", default="yes")]))
        self.assertIn("boolean_default_not_bool:target", r["errors"])
        r = check(variant([entry(type="number", default=True)]))
        self.assertIn("number_default_not_number:target", r["errors"])
        r = check(variant([entry(default=3)]))
        self.assertIn("string_default_not_string:target", r["errors"])

    def test_sensitive_plain_input_invalid(self):
        r = check(variant([entry(name="deploy_token")]))
        self.assertTrue(any("sensitive_plain_input" in e
                            for e in r["errors"]))

    def test_duplicate_and_type_drift(self):
        r = check(variant([entry(), entry()]))
        self.assertTrue(any(e.startswith("input_duplicate")
                            for e in r["errors"]))
        r = check(variant([entry(),
                           entry(source="call", type="number")]))
        self.assertEqual(r["verdict"], "pending")
        self.assertTrue(any("type_drift" in p for p in r["pending"]))

    def test_description_missing_pending(self):
        r = check(variant([entry(description_present=False)]))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("description_missing:dispatch:target", r["pending"])

    def test_declared_mismatch_and_bool(self):
        r = check(variant([entry()], declared_entry_count=9))
        self.assertIn("declared_entry_count_mismatch", r["errors"])
        r = check(variant([entry()], declared_required_count=True))
        self.assertIn("declared_required_count_mismatch", r["errors"])
        r = check(variant([entry(required="yes")]))
        self.assertIn("required_not_bool:target", r["errors"])

    def test_empty_pending_not_evidence(self):
        r = check(variant([]))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("entries_empty_not_evidence", r["pending"])

    def test_synthetic_price_credential_claims(self):
        r = check(variant([entry()], synthetic=True))
        self.assertEqual(r["verdict"], "synthetic_not_counted")
        r = check(variant([entry()], price=1))
        self.assertIn("price_must_be_null", r["errors"])
        r = check(variant([entry()], token_value="x"))
        self.assertIn("credential_field_rejected", r["errors"])
        self.assertNotIn("x", str(r))
        r = check(variant([entry()], ci_green=True))
        self.assertIn("claim_out_of_scope", r["errors"])
        r = check(variant([entry()], cancel_authorized=True))
        self.assertIn("claim_out_of_scope", r["errors"])

    def test_expression_default_pending(self):
        r = check(variant([entry(default="${{ vars.target }}")]))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("expression_default_unaudited:target", r["pending"])

    def test_dry_run(self):
        self.assertEqual(main([]), 0)


if __name__ == "__main__":
    unittest.main()
