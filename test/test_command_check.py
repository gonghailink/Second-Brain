import copy
import unittest

from command_check import check, main

BASE = {
    "checked_at": "2026-12-24T23:18:00+08:00",
    "workflow": "ci.yml",
    "entries": [
        {"job_id": "test", "command": "group",
         "message_present": True,
         "interpolates_untrusted_input": False},
        {"job_id": "test", "command": "error",
         "message_present": True,
         "interpolates_untrusted_input": False,
         "properties": {"file": "src/a.py", "line": 10,
                        "col": 3, "end_line": 12}},
        {"job_id": "test", "command": "endgroup"},
        {"job_id": "test", "command": "add-mask",
         "masked_source": "secret",
         "value_echoed_before_mask": False},
        {"job_id": "test", "command": "stop-commands",
         "token_source": "generated", "resumed": True},
    ],
    "declared_entry_count": 5, "declared_group_count": 1,
    "declared_annotation_count": 1,
    "synthetic": False, "price": None,
}


def variant(entries, **kw):
    r = copy.deepcopy(BASE)
    r["entries"] = entries
    r["declared_entry_count"] = None
    r["declared_group_count"] = None
    r["declared_annotation_count"] = None
    r.update(kw)
    return r


def entry(**kw):
    e = {"job_id": "test", "command": "warning",
         "message_present": True,
         "interpolates_untrusted_input": False}
    e.update(kw)
    return e


class CommandCheckTest(unittest.TestCase):
    def test_base_ok(self):
        r = check(copy.deepcopy(BASE))
        self.assertEqual(r["verdict"], "ok")
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])
        self.assertEqual(r["group_count"], 1)

    def test_deprecated_set_output(self):
        r = check(variant([entry(command="set-output")]))
        self.assertEqual(r["verdict"], "invalid")
        self.assertTrue(any(e.startswith(
            "command_deprecated_disabled:test:set-output")
            for e in r["errors"]))

    def test_deprecated_save_state_and_set_env(self):
        for cmd in ("save-state", "set-env", "add-path"):
            r = check(variant([entry(command=cmd)]))
            self.assertEqual(r["verdict"], "invalid", cmd)

    def test_unknown_command(self):
        r = check(variant([entry(command="eror")]))
        self.assertEqual(r["verdict"], "invalid")
        self.assertIn("command_unknown_silently_ignored:test:eror",
                      r["errors"])

    def test_group_unclosed_pending(self):
        r = check(variant([entry(command="group")]))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("group_not_closed:test:depth_1", r["pending"])

    def test_endgroup_without_group(self):
        r = check(variant([entry(command="endgroup")]))
        self.assertEqual(r["verdict"], "invalid")
        self.assertIn("endgroup_without_group:test:endgroup",
                      r["errors"])

    def test_group_pairing_per_job(self):
        r = check(variant([
            entry(command="group"),
            entry(job_id="lint", command="endgroup"),
            entry(command="endgroup")]))
        self.assertEqual(r["verdict"], "invalid")
        self.assertIn("endgroup_without_group:lint:endgroup",
                      r["errors"])

    def test_mask_literal_and_echoed(self):
        r = check(variant([entry(
            command="add-mask", masked_source="literal",
            value_echoed_before_mask=True)]))
        self.assertEqual(r["verdict"], "invalid")
        self.assertIn("mask_value_literal_in_workflow:test:add-mask",
                      r["errors"])
        self.assertIn("value_echoed_before_mask:test:add-mask",
                      r["errors"])

    def test_mask_undeclared_pending(self):
        r = check(variant([entry(command="add-mask")]))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("masked_source_not_declared:test:add-mask",
                      r["pending"])

    def test_untrusted_input_injection(self):
        r = check(variant([entry(
            interpolates_untrusted_input=True)]))
        self.assertEqual(r["verdict"], "invalid")
        self.assertIn("command_injection_untrusted_input:test:warning",
                      r["errors"])

    def test_annotation_properties_invalid(self):
        r = check(variant([entry(properties={
            "file": "a.py", "line": 10, "end_line": 5,
            "bogus": 1})]))
        self.assertEqual(r["verdict"], "invalid")
        self.assertIn("end_line_before_line:test:warning", r["errors"])
        self.assertIn("property_unknown:test:warning:bogus",
                      r["errors"])

    def test_col_without_line_and_bool_line(self):
        r = check(variant([entry(properties={"col": 2})]))
        self.assertIn("col_without_line:test:warning", r["errors"])
        r = check(variant([entry(properties={
            "file": "a.py", "line": True})]))
        self.assertIn(
            "property_not_positive_int:test:warning:line", r["errors"])

    def test_stop_commands_not_resumed_pending(self):
        r = check(variant([entry(
            command="stop-commands", token_source="generated",
            resumed=False)]))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn(
            "stop_commands_not_resumed_swallows_rest:"
            "test:stop-commands", r["pending"])

    def test_message_missing_and_debug_hidden(self):
        r = check(variant([entry(message_present=False)]))
        self.assertIn("message_missing:test:warning", r["errors"])
        r = check(variant([entry(command="debug",
                                 expected_visible=True)]))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn(
            "debug_hidden_without_step_debug_flag:test:debug",
            r["pending"])

    def test_declared_count_bool_mismatch(self):
        r = check(variant([entry()], declared_group_count=True))
        self.assertEqual(r["verdict"], "invalid")
        self.assertIn("declared_group_count_mismatch", r["errors"])

    def test_synthetic_price_claim_credential(self):
        self.assertEqual(
            check(variant([entry()], synthetic=True))["verdict"],
            "synthetic_not_counted")
        self.assertEqual(
            check(variant([entry()], price=1))["verdict"], "invalid")
        self.assertEqual(
            check(variant([entry()], cancel_authorized=True))["verdict"],
            "invalid")
        r = check(variant([entry(masked_value="x")]))
        self.assertEqual(r["verdict"], "invalid")
        self.assertNotIn("x", str(r["errors"]))

    def test_empty_entries_pending_not_evidence(self):
        r = check(variant([]))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("entries_empty_not_evidence", r["pending"])

    def test_main_dry_run(self):
        self.assertEqual(main([]), 0)


if __name__ == "__main__":
    unittest.main()
