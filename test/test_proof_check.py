import copy
import unittest
from datetime import datetime, timedelta, timezone

import ledger_check
import proof_check

CST = timezone(timedelta(hours=8))
AS_OF = datetime(2026, 12, 24, 20, 0, tzinfo=CST)
BUNDLE = "f" * 64


def criteria(proof="sync_handler_enable", statuses=("pass",) * 4):
    out = []
    for i, (name, status) in enumerate(
            zip(proof_check.CRITERIA[proof], statuses)):
        out.append({
            "name": name, "status": status,
            "checked_at": None if status == "not_run"
            else f"2026-12-24T1{i}:00:00+08:00",
            "evidence_sha256": None if status == "not_run"
            else chr(ord("a") + i) * 64})
    return out


def submission(proof="sync_handler_enable", statuses=("pass",) * 4, **kw):
    crit = criteria(proof, statuses)
    derived = proof_check.derive_status(crit)
    rec = {"proof_version": 1, "kind": proof_check.PROOF_KIND,
           "proof_id": "backup-proof-2026-12-24-abcd", "proof": proof,
           "declared_status": derived,
           "declared_pass_count": statuses.count("pass"),
           "declared_fail_count": statuses.count("fail"),
           "declared_not_run_count": statuses.count("not_run"),
           "criteria": crit, "evidence_bundle_sha256": BUNDLE,
           "checker": "sentinel", "executor": "deeprhys-chair",
           "approval_ref": "approval-backup-decision-2026-12-24-abcd"
           if derived == "pass"
           and proof in proof_check.RESERVED_PROOFS else None,
           "blocker": "handler hits zero" if derived == "blocked" else None,
           "submitted_at": "2026-12-24T19:00:00+08:00",
           "synthetic": False, "proof_hash": ""}
    rec.update(kw)
    if "proof_hash" not in kw:
        rec["proof_hash"] = proof_check.proof_hash(rec)
    return rec


def rehash(rec):
    rec["proof_hash"] = proof_check.proof_hash(rec)
    return rec


class ProofCheckTest(unittest.TestCase):
    def ok(self, rec, **kw):
        r = proof_check.check(rec, as_of=AS_OF, **kw)
        self.assertTrue(r["ok"], r)
        self.assertFalse(r["flips_true_number"])
        self.assertEqual(r["true_number"], "0/4")
        self.assertIsNone(r["price"])
        return r

    def bad(self, rec, needle, **kw):
        r = proof_check.check(rec, as_of=AS_OF, **kw)
        self.assertFalse(r["ok"], r)
        self.assertIn(needle, " ".join(r["issues"]))
        return r

    def test_valid_pass(self):
        r = self.ok(submission())
        self.assertEqual(r["derived_status"], "pass")
        self.assertEqual(r["verdict"], "proof_valid")

    def test_valid_reserved_pass_with_approval(self):
        self.ok(submission("decrypt_verify"))

    def test_reserved_pass_without_approval(self):
        rec = submission("keep2_delete", approval_ref=None)
        self.bad(rehash(rec), "必须带 approval_ref")

    def test_fail_derives_not_pass(self):
        r = self.ok(submission(
            statuses=("pass", "fail", "pass", "pass")))
        self.assertEqual(r["derived_status"], "not_pass")

    def test_not_run_derives_blocked(self):
        r = self.ok(submission(
            statuses=("pass", "pass", "not_run", "not_run")))
        self.assertEqual(r["derived_status"], "blocked")

    def test_declared_pass_over_not_run(self):
        rec = submission(statuses=("pass", "pass", "pass", "not_run"),
                         declared_status="pass", blocker=None)
        self.bad(rehash(rec), "不对平")

    def test_missing_criterion(self):
        rec = submission()
        rec["criteria"] = rec["criteria"][:3]
        rec["declared_pass_count"] = 3
        self.bad(rehash(rec), "恰按序")

    def test_wrong_proof_criteria(self):
        rec = submission()
        rec["criteria"] = criteria("version_deploy")
        self.bad(rehash(rec), "串证判据")

    def test_self_check_rejected(self):
        self.bad(rehash(submission(checker="deeprhys-chair")), "自证不算")

    def test_duplicate_evidence(self):
        rec = submission()
        rec["criteria"][1]["evidence_sha256"] = \
            rec["criteria"][0]["evidence_sha256"]
        self.bad(rehash(rec), "同一证据冒充")

    def test_not_run_with_evidence(self):
        rec = submission(statuses=("pass", "pass", "pass", "not_run"))
        rec["criteria"][3]["evidence_sha256"] = "e" * 64
        self.bad(rehash(rec), "not_run 不得带证据")

    def test_blocked_without_blocker(self):
        rec = submission(statuses=("not_run",) * 4, blocker=None)
        self.bad(rehash(rec), "点名真实 blocker")

    def test_hash_tamper(self):
        rec = submission()
        rec["checker"] = "liudi-seat"
        self.bad(rec, "proof_hash")

    def test_synthetic_and_empty(self):
        r = self.bad(rehash(submission(synthetic=True)), "永不计真")
        self.assertEqual(r["verdict"], "synthetic")
        r = proof_check.check(None, as_of=AS_OF)
        self.assertEqual(r["verdict"], "no_proof")
        self.assertFalse(r["ok"])

    def test_stale(self):
        rec = submission(proof_id="backup-proof-2026-11-01-abcd",
                         submitted_at="2026-11-01T19:00:00+08:00")
        for c in rec["criteria"]:
            c["checked_at"] = c["checked_at"].replace(
                "2026-12-24", "2026-11-01")
        r = proof_check.check(rehash(rec), as_of=AS_OF)
        self.assertEqual(r["verdict"], "stale_proof")
        self.assertFalse(r["ok"])

    def test_credential_field_rejected(self):
        rec = submission()
        rec["criteria"][0]["api_key"] = "x"
        self.bad(rehash(rec), "凭证形态字段")

    def _ledger(self, sync_status="pass", evidence=BUNDLE):
        entries = []
        for i, p in enumerate(ledger_check.PROOFS):
            status = sync_status if p == "sync_handler_enable" \
                else "not_pass"
            entries.append({
                "seq": i + 1, "proof": p, "status": status,
                "evidence_sha256": evidence if status == "pass" else None,
                "checked_at": f"2026-12-24T1{i}:30:00+08:00",
                "checker": "sentinel", "executor": "deeprhys-chair",
                "approval_ref": None, "blocker": None})
        current = ledger_check.derive_current(entries)
        n = sum(1 for s in current.values() if s == "pass")
        return {"ledger_version": 1, "kind": ledger_check.LEDGER_KIND,
                "declared_entry_count": len(entries),
                "declared_pass_count": n,
                "declared_true_number": f"{n}/4",
                "declared_current": current, "entries": entries,
                "synthetic": False,
                "ledger_hash": ledger_check.ledger_hash(entries)}

    def test_ledger_cross_check_ok(self):
        self.ok(submission(), ledger=self._ledger())

    def test_ledger_cross_check_drift(self):
        self.bad(submission(), "不对平",
                 ledger=self._ledger(sync_status="not_pass"))
        self.bad(submission(), "bundle 哈希不对平",
                 ledger=self._ledger(evidence="e" * 64))


if __name__ == "__main__":
    unittest.main()
