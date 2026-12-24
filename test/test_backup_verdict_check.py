import copy, hashlib, unittest
from datetime import datetime, timedelta, timezone

import backup_verdict_check as bvc

CST = timezone(timedelta(hours=8))
AS_OF = datetime(2026, 12, 24, 21, 0, tzinfo=CST)


def sha(text):
    return hashlib.sha256(text.encode()).hexdigest()


def valid():
    proofs = [{"proof": p, "status": "pass",
               "evidence_sha256": sha(p), "reason_code": None,
               "checked_at": "2026-12-24T20:00:00+08:00"}
              for p in bvc.PROOFS]
    rec = {"verdict_version": 1, "kind": bvc.VERDICT_KIND,
           "verdict_id": "backup-verdict-2026-12-24-night1",
           "adjudicated_at": "2026-12-24T20:30:00+08:00",
           "submitted_by": "liudi-seat", "adjudicator": "deeprhys-chair",
           "verdict": "pass", "proofs": proofs,
           "next_action": "accept_review", "revisit_at": None,
           "public_claim": True, "synthetic": False}
    return rehash(rec)


def rehash(rec):
    proofs = rec["proofs"]
    for status in ("pass", "fail", "pending"):
        rec[f"declared_{status}_count"] = sum(
            1 for p in proofs if p.get("status") == status)
    rec["verdict_hash"] = bvc.verdict_hash(rec)
    return rec


def make_pending():
    rec = valid()
    rec["proofs"][1].update(status="pending", evidence_sha256=None,
                            reason_code="approval_pending")
    rec.update(verdict="pending", next_action="wait_approval",
               revisit_at="2026-12-31T20:30:00+08:00",
               public_claim=False)
    return rehash(rec)


def make_fail():
    rec = make_pending()
    rec["proofs"][0].update(status="fail", reason_code="check_failed")
    rec.update(verdict="fail", next_action="fix_and_rerun")
    return rehash(rec)


class VerdictCheck(unittest.TestCase):
    def chk(self, rec, **kw):
        return bvc.check(rec, as_of=AS_OF, **kw)

    def test_valid_pass(self):
        r = self.chk(valid())
        self.assertTrue(r["ok"], r)
        self.assertEqual(r["verdict"], "verdict_pass")
        self.assertEqual(r["derived_pass_count"], 4)
        self.assertFalse(r["flips_true_number"])
        self.assertFalse(r["restorable"])
        self.assertIsNone(r["price"])

    def test_valid_pending(self):
        r = self.chk(make_pending())
        self.assertTrue(r["ok"], r)
        self.assertEqual(r["verdict"], "verdict_pending")
        self.assertEqual(r["pending_proofs"], ["decrypt_verify"])

    def test_valid_fail_beats_pending(self):
        r = self.chk(make_fail())
        self.assertTrue(r["ok"], r)
        self.assertEqual(r["verdict"], "verdict_fail")
        self.assertEqual(r["failed_proofs"], ["sync_handler_enable"])

    def test_no_verdict_and_synthetic(self):
        self.assertEqual(self.chk(None)["verdict"], "no_verdict")
        rec = valid()
        rec["synthetic"] = True
        r = self.chk(rehash(rec))
        self.assertFalse(r["ok"])
        self.assertEqual(r["verdict"], "synthetic")

    def test_pending_cannot_claim_pass(self):
        rec = make_pending()
        rec.update(verdict="pass", next_action="accept_review",
                   revisit_at=None, public_claim=True)
        self.assertFalse(self.chk(rehash(rec))["ok"])

    def test_fail_cannot_claim_pending(self):
        rec = make_fail()
        rec.update(verdict="pending", next_action="collect_evidence")
        self.assertFalse(self.chk(rehash(rec))["ok"])

    def test_missing_proof_rejected(self):
        rec = valid()
        rec["proofs"] = rec["proofs"][:3]
        self.assertFalse(self.chk(rehash(rec))["ok"])

    def test_duplicate_proof_and_sha_rejected(self):
        rec = valid()
        rec["proofs"][1]["proof"] = rec["proofs"][0]["proof"]
        self.assertFalse(self.chk(rehash(rec))["ok"])
        rec = valid()
        rec["proofs"][1]["evidence_sha256"] = \
            rec["proofs"][0]["evidence_sha256"]
        self.assertFalse(self.chk(rehash(rec))["ok"])

    def test_pass_needs_evidence_no_reason_fresh(self):
        rec = valid()
        rec["proofs"][0]["evidence_sha256"] = None
        self.assertFalse(self.chk(rehash(rec))["ok"])
        rec = valid()
        rec["proofs"][0]["reason_code"] = "check_failed"
        self.assertFalse(self.chk(rehash(rec))["ok"])
        rec = valid()
        rec["proofs"][0]["checked_at"] = "2026-11-01T20:00:00+08:00"
        self.assertFalse(self.chk(rehash(rec))["ok"])

    def test_fail_and_pending_reason_rules(self):
        rec = make_fail()
        rec["proofs"][0]["reason_code"] = "evidence_missing"
        self.assertFalse(self.chk(rehash(rec))["ok"])
        rec = make_pending()
        rec["proofs"][1]["evidence_sha256"] = sha("x")
        self.assertFalse(self.chk(rehash(rec))["ok"])
        rec = make_pending()
        rec["proofs"][1]["reason_code"] = None
        self.assertFalse(self.chk(rehash(rec))["ok"])

    def test_checked_after_adjudication_rejected(self):
        rec = valid()
        rec["proofs"][0]["checked_at"] = "2026-12-24T20:45:00+08:00"
        self.assertFalse(self.chk(rehash(rec))["ok"])

    def test_self_adjudication_rejected(self):
        rec = valid()
        rec["adjudicator"] = "liudi-seat"
        self.assertFalse(self.chk(rehash(rec))["ok"])

    def test_next_action_and_revisit_bite(self):
        rec = valid()
        rec["next_action"] = "escalate"
        self.assertFalse(self.chk(rehash(rec))["ok"])
        rec = make_pending()
        rec["revisit_at"] = None
        self.assertFalse(self.chk(rehash(rec))["ok"])
        rec = make_pending()
        rec["revisit_at"] = "2027-03-01T20:30:00+08:00"
        self.assertFalse(self.chk(rehash(rec))["ok"])
        rec = valid()
        rec["revisit_at"] = "2026-12-31T20:30:00+08:00"
        self.assertFalse(self.chk(rehash(rec))["ok"])

    def test_public_claim_only_on_pass(self):
        rec = make_pending()
        rec["public_claim"] = True
        self.assertFalse(self.chk(rehash(rec))["ok"])

    def test_declared_counts_and_hash_drift(self):
        rec = valid()
        rec["declared_pass_count"] = 3
        rec["verdict_hash"] = bvc.verdict_hash(rec)
        self.assertFalse(self.chk(rec)["ok"])
        rec = valid()
        rec["next_action"] = "accept_review"
        rec["adjudicator"] = "sentinel"
        self.assertFalse(self.chk(rec)["ok"])  # hash 未复算

    def test_stale_verdict(self):
        r = bvc.check(valid(), as_of=AS_OF + timedelta(days=31))
        self.assertFalse(r["ok"])
        self.assertEqual(r["verdict"], "stale_verdict")

    def test_credential_field_rejected_not_echoed(self):
        rec = valid()
        rec["proofs"][0]["api_key"] = "should-not-echo"
        r = self.chk(rec)
        self.assertFalse(r["ok"])
        self.assertNotIn("should-not-echo", str(r))

    def test_ledger_cross_check(self):
        ledger = {"declared_current": {p: "pass" for p in bvc.PROOFS}}
        self.assertTrue(self.chk(valid(), ledger=ledger)["ok"])
        ledger["declared_current"]["decrypt_verify"] = "blocked"
        self.assertFalse(self.chk(valid(), ledger=ledger)["ok"])
        ledger = {"declared_current": {
            "sync_handler_enable": "pass", "decrypt_verify": "blocked",
            "keep2_delete": "pass", "version_deploy": "pass"}}
        self.assertTrue(self.chk(make_pending(), ledger=ledger)["ok"])


if __name__ == "__main__":
    unittest.main()
