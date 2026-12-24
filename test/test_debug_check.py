import unittest

from debug_check import check, main


def entry(**kw):
    e = {"run_id": 123, "scope": "rerun", "step_debug": True,
         "runner_debug": False, "enabled_by_role": "maintainer",
         "reason_present": True,
         "expires_at": "2026-12-25T00:00:00+08:00",
         "public_repo": False, "secrets_in_scope": True,
         "default_on": False}
    e.update(kw)
    return e


def receipt(entries=None, **kw):
    entries = [entry()] if entries is None else entries
    r = {"checked_at": "2026-12-24T23:52:00+08:00",
         "workflow": "ci.yml", "entries": entries,
         "declared_entry_count": len(entries),
         "declared_debug_run_count": sum(
             1 for e in entries if isinstance(e, dict)
             and (e.get("step_debug") is True
                  or e.get("runner_debug") is True)),
         "synthetic": False, "price": None}
    r.update(kw)
    return r


class DebugCheckTest(unittest.TestCase):
    def test_ok(self):
        r = check(receipt())
        self.assertEqual(r["verdict"], "ok")
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])

    def test_manual_input_ok(self):
        e = entry(scope="manual_dispatch_input")
        self.assertEqual(check(receipt([e]))["verdict"], "ok")

    def test_repo_variable_invalid(self):
        r = check(receipt([entry(scope="repo_variable")]))
        self.assertIn("entry[0]_persistent_debug_variable_always_on",
                      r["errors"])

    def test_org_variable_invalid(self):
        r = check(receipt([entry(scope="org_variable",
                                  runner_debug=True)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_workflow_env_hardcoded_invalid(self):
        r = check(receipt([entry(scope="workflow_env")]))
        self.assertIn("entry[0]_debug_hardcoded_in_workflow", r["errors"])

    def test_default_on_invalid(self):
        r = check(receipt([entry(scope="manual_dispatch_input",
                                  default_on=True)]))
        self.assertIn("entry[0]_debug_default_on", r["errors"])

    def test_runner_debug_public_secrets_invalid(self):
        e = entry(runner_debug=True, public_repo=True)
        r = check(receipt([e]))
        self.assertIn("entry[0]_runner_debug_public_repo_with_secrets",
                      r["errors"])

    def test_step_debug_public_pending(self):
        r = check(receipt([entry(public_repo=True)]))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("entry[0]_step_debug_public_logs", r["pending"])

    def test_no_debug_pending(self):
        r = check(receipt([entry(step_debug=False)]))
        self.assertIn("entry[0]_no_debug_enabled", r["pending"])

    def test_read_role_invalid(self):
        r = check(receipt([entry(enabled_by_role="read")]))
        self.assertIn("entry[0]_debug_enabled_by_unprivileged_role",
                      r["errors"])

    def test_write_role_pending(self):
        r = check(receipt([entry(enabled_by_role="write")]))
        self.assertEqual(r["verdict"], "pending")

    def test_no_reason_pending(self):
        r = check(receipt([entry(reason_present=False)]))
        self.assertIn("entry[0]_no_debug_reason", r["pending"])

    def test_no_expiry_pending(self):
        r = check(receipt([entry(expires_at=None)]))
        self.assertIn("entry[0]_no_debug_expiry", r["pending"])

    def test_expired_invalid(self):
        r = check(receipt([entry(
            expires_at="2026-12-24T00:00:00+08:00")]))
        self.assertIn("entry[0]_debug_expired_but_still_registered",
                      r["errors"])

    def test_expiry_too_far_pending(self):
        r = check(receipt([entry(
            expires_at="2027-01-24T00:00:00+08:00")]))
        self.assertIn("entry[0]_debug_expiry_too_far", r["pending"])

    def test_bool_run_id_invalid(self):
        r = check(receipt([entry(run_id=True)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_duplicate_run_invalid(self):
        r = check(receipt([entry(), entry()]))
        self.assertIn("entry[1]_duplicate_run_id", r["errors"])

    def test_empty_pending(self):
        r = check(receipt([]))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("no_debug_entries", r["pending"])

    def test_count_mismatch(self):
        r = check(receipt(declared_debug_run_count=0))
        self.assertIn("declared_debug_run_count_mismatch", r["errors"])

    def test_credential_field_rejected(self):
        e = entry()
        e["debug_token"] = "x"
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
