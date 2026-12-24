import unittest

from fork_check import check, main

PRIVILEGED = {"pull_request_target", "workflow_run", "issue_comment"}


def entry(**kw):
    e = {"job_id": "build", "trigger": "pull_request",
         "head_repo_kind": "fork", "checkout_ref_kind": "head",
         "runs_pr_code": True, "secrets_available": False,
         "write_token": False, "approval_gate": False,
         "author_association_checked": False}
    e.update(kw)
    return e


def receipt(entries=None, **kw):
    entries = [entry()] if entries is None else entries
    r = {"checked_at": "2026-12-24T23:55:00+08:00",
         "workflow": "ci.yml", "entries": entries,
         "declared_entry_count": len(entries),
         "declared_privileged_count": sum(
             1 for e in entries if isinstance(e, dict)
             and e.get("trigger") in PRIVILEGED),
         "synthetic": False, "price": None}
    r.update(kw)
    return r


class ForkCheckTest(unittest.TestCase):
    def test_fork_pr_ok(self):
        r = check(receipt())
        self.assertEqual(r["verdict"], "ok")
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])

    def test_target_base_no_run_ok(self):
        e = entry(trigger="pull_request_target", checkout_ref_kind="base",
                  runs_pr_code=False, secrets_available=True,
                  write_token=True)
        self.assertEqual(check(receipt([e]))["verdict"], "ok")

    def test_pwn_request_invalid(self):
        e = entry(trigger="pull_request_target", secrets_available=True)
        r = check(receipt([e]))
        self.assertEqual(r["verdict"], "invalid")
        self.assertIn("entry[0]_pwn_request_target_runs_fork_code",
                      r["errors"])
        self.assertIn(
            "entry[0]_privileged_context_runs_fork_code_with_keys",
            r["errors"])

    def test_target_head_sha_no_keys_pending(self):
        e = entry(trigger="pull_request_target",
                  checkout_ref_kind="head_sha")
        r = check(receipt([e]))
        self.assertEqual(r["verdict"], "invalid")  # pwn shape regardless
        self.assertIn("entry[0]_pwn_request_target_runs_fork_code",
                      r["errors"])

    def test_workflow_run_with_keys_invalid(self):
        e = entry(trigger="workflow_run", checkout_ref_kind="none",
                  write_token=True)
        r = check(receipt([e]))
        self.assertIn(
            "entry[0]_privileged_context_runs_fork_code_with_keys",
            r["errors"])

    def test_workflow_run_no_keys_pending(self):
        e = entry(trigger="workflow_run", checkout_ref_kind="none",
                  approval_gate=True)
        r = check(receipt([e]))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn(
            "entry[0]_workflow_run_executes_pr_artifact_unaudited",
            r["pending"])

    def test_chatops_without_assoc_pending(self):
        e = entry(trigger="issue_comment", checkout_ref_kind="base",
                  runs_pr_code=False)
        r = check(receipt([e]))
        self.assertIn(
            "entry[0]_chatops_without_author_association_check",
            r["pending"])

    def test_chatops_with_assoc_ok(self):
        e = entry(trigger="issue_comment", checkout_ref_kind="base",
                  runs_pr_code=False, author_association_checked=True)
        self.assertEqual(check(receipt([e]))["verdict"], "ok")

    def test_privileged_unknown_head_pending(self):
        e = entry(trigger="workflow_run", head_repo_kind="unknown",
                  checkout_ref_kind="none")
        r = check(receipt([e]))
        self.assertIn(
            "entry[0]_privileged_runs_code_head_origin_unknown",
            r["pending"])

    def test_fork_pr_secrets_claimed_invalid(self):
        r = check(receipt([entry(secrets_available=True)]))
        self.assertIn("entry[0]_fork_pr_secrets_claimed_impossible",
                      r["errors"])

    def test_fork_pr_write_claimed_invalid(self):
        r = check(receipt([entry(write_token=True)]))
        self.assertIn("entry[0]_fork_pr_write_token_claimed_impossible",
                      r["errors"])

    def test_same_repo_pr_with_secrets_ok(self):
        e = entry(head_repo_kind="same", secrets_available=True,
                  write_token=True)
        self.assertEqual(check(receipt([e]))["verdict"], "ok")

    def test_checkout_unknown_pending(self):
        r = check(receipt([entry(checkout_ref_kind="unknown")]))
        self.assertIn("entry[0]_checkout_ref_unknown_unaudited",
                      r["pending"])

    def test_bool_flag_invalid(self):
        r = check(receipt([entry(runs_pr_code="yes")]))
        self.assertEqual(r["verdict"], "invalid")

    def test_duplicate_invalid(self):
        r = check(receipt([entry(), entry()]))
        self.assertIn("entry[1]_duplicate_fork_entry", r["errors"])

    def test_empty_pending(self):
        r = check(receipt([]))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("no_fork_entries", r["pending"])

    def test_count_mismatch(self):
        r = check(receipt(declared_entry_count=9))
        self.assertIn("declared_entry_count_mismatch", r["errors"])

    def test_privileged_count_mismatch(self):
        r = check(receipt(declared_privileged_count=1))
        self.assertIn("declared_privileged_count_mismatch", r["errors"])

    def test_credential_field_rejected(self):
        e = entry()
        e["fork_token"] = "x"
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
