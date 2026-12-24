import unittest

from checkout_check import check, main


def entry(**kw):
    e = {"job_id": "test", "trigger": "pull_request",
         "fork_pr": False, "ref_kind": "default",
         "persist_credentials": False, "fetch_depth": 1,
         "submodules": "none", "lfs": False, "clean": True,
         "path": ".", "token_kind": "default",
         "uploads_artifact": False}
    e.update(kw)
    return e


def receipt(entries=None, **kw):
    entries = [entry()] if entries is None else entries
    r = {"checked_at": "2026-12-24T23:43:00+08:00",
         "workflow": "ci.yml", "entries": entries,
         "declared_entry_count": len(entries),
         "declared_persist_count": sum(
             1 for e in entries
             if isinstance(e, dict)
             and e.get("persist_credentials") is True),
         "synthetic": False, "price": None}
    r.update(kw)
    return r


class CheckoutCheckTest(unittest.TestCase):
    def test_ok(self):
        r = check(receipt())
        self.assertEqual(r["verdict"], "ok")
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])

    def test_prt_head_checkout_rejected(self):
        for ref in ("head_sha", "head_ref", "expression"):
            r = check(receipt([entry(
                trigger="pull_request_target", ref_kind=ref)]))
            self.assertIn("entry[0]_prt_untrusted_head_checkout",
                          r["errors"])

    def test_prt_base_checkout_ok(self):
        r = check(receipt([entry(trigger="pull_request_target",
                                 ref_kind="base_ref")]))
        self.assertEqual(r["verdict"], "ok")

    def test_persist_credentials_pending(self):
        r = check(receipt([entry(persist_credentials=True)]))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("entry[0]_persist_credentials_token_left",
                      r["pending"])

    def test_persist_plus_artifact_leak(self):
        r = check(receipt([entry(persist_credentials=True,
                                 uploads_artifact=True)]))
        self.assertIn("entry[0]_persist_credentials_artifact_leak",
                      r["errors"])

    def test_fetch_depth(self):
        r = check(receipt([entry(fetch_depth=0)]))
        self.assertIn("entry[0]_fetch_depth_full_history",
                      r["pending"])
        for bad in (-1, True, "1", None):
            r = check(receipt([entry(fetch_depth=bad)]))
            self.assertIn("entry[0]_fetch_depth_invalid", r["errors"])

    def test_submodules_recursive_pending(self):
        r = check(receipt([entry(submodules="recursive")]))
        self.assertEqual(r["verdict"], "pending")
        r = check(receipt([entry(submodules="yes")]))
        self.assertIn("entry[0]_submodules_invalid", r["errors"])

    def test_clean_false_pending(self):
        r = check(receipt([entry(clean=False)]))
        self.assertIn("entry[0]_clean_false_dirty_carryover",
                      r["pending"])

    def test_path_escapes(self):
        for bad in ("/tmp/x", "../x", "~/x", "a/../../b"):
            r = check(receipt([entry(path=bad)]))
            self.assertIn("entry[0]_path_escapes_workspace",
                          r["errors"])

    def test_duplicate_path_same_job(self):
        r = check(receipt([entry(), entry()]))
        self.assertIn("entry[1]_duplicate_checkout_path", r["errors"])
        r = check(receipt([entry(), entry(job_id="build")]))
        self.assertEqual(r["verdict"], "ok")

    def test_custom_pat_fork_rejected(self):
        r = check(receipt([entry(token_kind="custom_pat",
                                 fork_pr=True)]))
        self.assertIn("entry[0]_custom_pat_fork_pr", r["errors"])
        r = check(receipt([entry(token_kind="custom_pat")]))
        self.assertIn("entry[0]_custom_pat_broad", r["pending"])

    def test_persist_without_token(self):
        r = check(receipt([entry(token_kind="none",
                                 persist_credentials=True)]))
        self.assertIn("entry[0]_persist_without_token", r["errors"])

    def test_ref_expression_pending(self):
        r = check(receipt([entry(ref_kind="expression")]))
        self.assertIn("entry[0]_ref_expression_unaudited",
                      r["pending"])

    def test_declared_mismatch_and_bool(self):
        r = check(receipt(declared_entry_count=9))
        self.assertIn("declared_entry_count_mismatch", r["errors"])
        r = check(receipt(declared_persist_count=True))
        self.assertIn("declared_persist_count_not_int", r["errors"])

    def test_empty_pending(self):
        r = check(receipt([]))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("no_checkout_entries_recorded", r["pending"])

    def test_synthetic_price_green_claims(self):
        self.assertEqual(check(receipt(synthetic=True))["verdict"],
                         "invalid")
        self.assertEqual(check(receipt(price=1))["verdict"], "invalid")
        self.assertEqual(check(receipt(ci_green=True))["verdict"],
                         "invalid")
        self.assertEqual(
            check(receipt(cancel_authorized=True))["verdict"],
            "invalid")

    def test_credential_rejected_not_echoed(self):
        r = check(receipt([entry(checkout_token="x")]))
        self.assertEqual(r["errors"], ["credential_field_rejected"])

    def test_bad_checked_at_and_workflow(self):
        r = check(receipt(checked_at="2026-12-24 23:43"))
        self.assertIn("checked_at_invalid", r["errors"])
        r = check(receipt(workflow=""))
        self.assertIn("workflow_missing", r["errors"])

    def test_dry_run(self):
        self.assertEqual(main([]), 1)


if __name__ == "__main__":
    unittest.main()
