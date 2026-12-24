import copy
import unittest
from datetime import datetime, timedelta, timezone

import backup_claim_check as claim
import ledger_check

CST = timezone(timedelta(hours=8))
AS_OF = datetime(2026, 12, 24, 20, 0, tzinfo=CST)
EV = {p: chr(ord("a") + i) * 64 for i, p in enumerate(ledger_check.PROOFS)}


def make_ledger(**statuses):
    entries = []
    for i, p in enumerate(ledger_check.PROOFS):
        status = statuses.get(p, "not_pass")
        entries.append({
            "seq": i + 1, "proof": p, "status": status,
            "evidence_sha256": EV[p] if status == "pass" else None,
            "checked_at": f"2026-12-24T1{i}:00:00+08:00",
            "checker": "sentinel", "executor": "deeprhys-chair",
            "approval_ref": "approval-backup-decision-2026-12-24-abcd"
            if status == "pass" and p in ledger_check.RESERVED_PROOFS
            else None,
            "blocker": "handler hits zero" if status == "blocked" else None})
    current = ledger_check.derive_current(entries)
    n = sum(1 for s in current.values() if s == "pass")
    return {"ledger_version": 1, "kind": ledger_check.LEDGER_KIND,
            "declared_entry_count": len(entries),
            "declared_pass_count": n, "declared_true_number": f"{n}/4",
            "declared_current": current, "entries": entries,
            "synthetic": False,
            "ledger_hash": ledger_check.ledger_hash(entries)}


def make_claim(ledger=None, **kw):
    ledger = ledger or make_ledger()
    current = dict(ledger["declared_current"])
    n = sum(1 for s in current.values() if s == "pass")
    rec = {"claim_version": 1, "kind": claim.CLAIM_KIND,
           "claim_id": "backup-claim-2026-12-24-abcd",
           "claimed_at": "2026-12-24T19:00:00+08:00",
           "claimant": "deeprhys-chair", "audience": "internal",
           "wording": claim.derive_wording(current),
           "claimed_current": current, "claimed_pass_count": n,
           "claimed_true_number": f"{n}/4",
           "evidence_refs": {p: EV[p] if current[p] == "pass" else None
                             for p in ledger_check.PROOFS},
           "ledger_hash": ledger["ledger_hash"], "synthetic": False}
    rec.update(kw)
    rec["claim_hash"] = claim.claim_hash(rec)
    return rec


class BackupClaimCheckTest(unittest.TestCase):
    def ok(self, rec, **kw):
        r = claim.check(rec, as_of=AS_OF, **kw)
        self.assertTrue(r["ok"], r)
        self.assertFalse(r["flips_true_number"])
        self.assertEqual(r["true_number"], "0/4")
        self.assertIsNone(r["price"])
        return r

    def bad(self, rec, needle, **kw):
        r = claim.check(rec, as_of=AS_OF, **kw)
        self.assertFalse(r["ok"], r)
        self.assertIn(needle, " ".join(r["issues"]))
        return r

    def test_valid_zero_of_four_with_ledger(self):
        led = make_ledger()
        self.ok(make_claim(led), ledger=led)

    def test_valid_partial_one_pass(self):
        led = make_ledger(sync_handler_enable="pass")
        r = self.ok(make_claim(led), ledger=led)
        self.assertEqual(r["derived_wording"], "partial")

    def test_valid_all_pass_external(self):
        led = make_ledger(**{p: "pass" for p in ledger_check.PROOFS})
        self.ok(make_claim(led, audience="external"), ledger=led)

    def test_empty_no_claim(self):
        r = claim.check(None, as_of=AS_OF)
        self.assertEqual(r["verdict"], "no_claim")
        self.assertFalse(r["ok"])

    def test_inflated_true_number_rejected(self):
        self.bad(make_claim(claimed_pass_count=4,
                            claimed_true_number="4/4"), "不对平")

    def test_wording_overclaim_rejected(self):
        self.bad(make_claim(wording="all_pass"), "措辞不得高于证据")

    def test_restorable_never_endorsed(self):
        led = make_ledger(**{p: "pass" for p in ledger_check.PROOFS})
        self.bad(make_claim(led, wording="restorable"), "永不背书可恢复")

    def test_pass_without_evidence_rejected(self):
        led = make_ledger(sync_handler_enable="pass")
        rec = make_claim(led)
        rec["evidence_refs"]["sync_handler_enable"] = None
        rec["claim_hash"] = claim.claim_hash(rec)
        self.bad(rec, "必须带 evidence")

    def test_nonpass_with_evidence_rejected(self):
        rec = make_claim()
        rec["evidence_refs"]["decrypt_verify"] = EV["decrypt_verify"]
        rec["claim_hash"] = claim.claim_hash(rec)
        self.bad(rec, "不得带 evidence")

    def test_duplicate_evidence_rejected(self):
        led = make_ledger(sync_handler_enable="pass",
                          version_deploy="pass")
        rec = make_claim(led)
        rec["evidence_refs"]["version_deploy"] = EV["sync_handler_enable"]
        rec["claim_hash"] = claim.claim_hash(rec)
        self.bad(rec, "同一证据冒充多证")

    def test_ledger_mismatch_overclaim_rejected(self):
        led = make_ledger()
        other = make_ledger(sync_handler_enable="pass")
        self.bad(make_claim(other), "不对平", ledger=led)

    def test_stale_ledger_hash_rejected(self):
        led = make_ledger()
        rec = make_claim(led, ledger_hash="f" * 64)
        self.bad(rec, "旧宣称失效", ledger=led)

    def test_tampered_claim_hash_rejected(self):
        rec = make_claim()
        rec["wording"] = "partial"
        self.bad(rec, "宣称后改口")

    def test_synthetic_never_counts(self):
        r = self.bad(make_claim(synthetic=True), "永不计真")
        self.assertEqual(r["verdict"], "synthetic")

    def test_stale_claim_rejected(self):
        rec = make_claim(claimed_at="2026-12-10T19:00:00+08:00",
                         claim_id="backup-claim-2026-12-10-abcd")
        r = self.bad(rec, "过期")
        self.assertEqual(r["verdict"], "stale_claim")

    def test_credential_field_rejected_no_echo(self):
        rec = make_claim()
        rec["passphrase"] = "should-not-echo"
        r = self.bad(rec, "凭证形态字段拒绝")
        self.assertNotIn("should-not-echo", " ".join(r["issues"]))

    def test_missing_proof_rejected(self):
        rec = make_claim()
        del rec["claimed_current"]["version_deploy"]
        rec["claim_hash"] = claim.claim_hash(rec)
        self.bad(rec, "恰列四证")

    def test_invalid_ledger_rejected(self):
        led = make_ledger()
        bad_led = copy.deepcopy(led)
        bad_led["declared_pass_count"] = 4
        self.bad(make_claim(led), "总账本身无效", ledger=bad_led)


if __name__ == "__main__":
    unittest.main()
