import copy
import unittest

from attestation_check import check, main

DIGEST = "sha256:" + "a" * 64


def entry(**kw):
    e = {"job_id": "attest", "kind": "build_provenance",
         "subject_digest": DIGEST,
         "predicate_type": "https://slsa.dev/provenance/v1",
         "id_token": "write", "attestations": "write",
         "contents": "read", "trigger": "push", "fork_pr": False}
    e.update(kw)
    return e


def receipt(entries=None, **kw):
    entries = [entry()] if entries is None else entries
    r = {"checked_at": "2026-12-24T23:40:00+08:00",
         "workflow": "release.yml", "entries": entries,
         "declared_entry_count": len(entries),
         "declared_provenance_count": sum(
             1 for e in entries
             if isinstance(e, dict)
             and e.get("kind") == "build_provenance"),
         "synthetic": False, "price": None}
    r.update(kw)
    return r


class AttestationCheckTest(unittest.TestCase):
    def test_ok(self):
        r = check(receipt())
        self.assertEqual(r["verdict"], "ok")
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])

    def test_sbom_ok_with_provenance(self):
        sbom = entry(job_id="sbom", kind="sbom",
                     subject_digest="sha256:" + "b" * 64,
                     predicate_type="https://spdx.dev/Document/v2.3")
        self.assertEqual(check(receipt([entry(), sbom]))["verdict"], "ok")

    def test_sbom_only_pending_no_provenance(self):
        sbom = entry(kind="sbom",
                     predicate_type="https://cyclonedx.org/bom")
        r = check(receipt([sbom]))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("no_build_provenance_entry", r["pending"])

    def test_missing_id_token_write(self):
        r = check(receipt([entry(id_token="read")]))
        self.assertEqual(r["verdict"], "invalid")
        self.assertIn("entry[0]_attest_without_id_token_write",
                      r["errors"])

    def test_missing_attestations_write(self):
        r = check(receipt([entry(attestations="none")]))
        self.assertIn("entry[0]_attest_without_attestations_write",
                      r["errors"])

    def test_contents_write_pending(self):
        r = check(receipt([entry(contents="write")]))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("entry[0]_contents_write_broad", r["pending"])

    def test_bad_digest(self):
        for bad in ("sha256:abc", "md5:" + "a" * 32, "a" * 64, None):
            r = check(receipt([entry(subject_digest=bad)]))
            self.assertIn("entry[0]_subject_digest_invalid", r["errors"])

    def test_predicate_mismatch(self):
        r = check(receipt([entry(
            predicate_type="https://spdx.dev/Document/v2.3")]))
        self.assertIn("entry[0]_predicate_kind_mismatch", r["errors"])

    def test_fork_pr_rejected(self):
        r = check(receipt([entry(fork_pr=True,
                                 trigger="pull_request")]))
        self.assertIn("entry[0]_fork_pr_attestation", r["errors"])

    def test_prt_pending(self):
        r = check(receipt([entry(trigger="pull_request_target")]))
        self.assertEqual(r["verdict"], "pending")

    def test_duplicate_rejected(self):
        r = check(receipt([entry(), entry()]))
        self.assertIn("entry[1]_duplicate_attestation", r["errors"])

    def test_declared_mismatch_and_bool(self):
        r = check(receipt(declared_entry_count=9))
        self.assertIn("declared_entry_count_mismatch", r["errors"])
        r = check(receipt(declared_provenance_count=True))
        self.assertIn("declared_provenance_count_not_int", r["errors"])

    def test_empty_pending(self):
        r = check(receipt([]))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("no_attestation_entries_recorded", r["pending"])

    def test_synthetic_price_green_claims(self):
        self.assertEqual(check(receipt(synthetic=True))["verdict"],
                         "invalid")
        self.assertEqual(check(receipt(price=1))["verdict"], "invalid")
        self.assertEqual(check(receipt(ci_green=True))["verdict"],
                         "invalid")
        self.assertEqual(
            check(receipt(cancel_authorized=True))["verdict"], "invalid")

    def test_credential_rejected_not_echoed(self):
        r = check(receipt([entry(signing_key="x")]))
        self.assertEqual(r["errors"], ["credential_field_rejected"])

    def test_bad_checked_at_and_workflow(self):
        r = check(receipt(checked_at="2026-12-24 23:40"))
        self.assertIn("checked_at_invalid", r["errors"])
        r = check(receipt(workflow=""))
        self.assertIn("workflow_missing", r["errors"])

    def test_dry_run(self):
        self.assertEqual(main([]), 1)


if __name__ == "__main__":
    unittest.main()
