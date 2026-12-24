import unittest
from datetime import datetime, timedelta, timezone

import ledger_check

CST = timezone(timedelta(hours=8))
AS_OF = datetime(2026, 12, 24, 20, 0, tzinfo=CST)
EV = "a" * 64


def entry(seq, proof, status="not_pass", **kw):
    e = {"seq": seq, "proof": proof, "status": status,
         "evidence_sha256": EV if status == "pass" else None,
         "checked_at": f"2026-12-24T1{seq}:00:00+08:00",
         "checker": "sentinel", "executor": "deeprhys-chair",
         "approval_ref": "approval-backup-decision-2026-12-24-abcd"
         if status == "pass" and proof in ledger_check.RESERVED_PROOFS
         else None,
         "blocker": "handler hits zero" if status == "blocked" else None}
    e.update(kw)
    return e


def four(**statuses):
    return [entry(i + 1, p, statuses.get(p, "not_pass"))
            for i, p in enumerate(ledger_check.PROOFS)]


def ledger(entries, **kw):
    current = ledger_check.derive_current(entries)
    n = sum(1 for s in current.values() if s == "pass")
    rec = {"ledger_version": 1, "kind": ledger_check.LEDGER_KIND,
           "declared_entry_count": len(entries),
           "declared_pass_count": n,
           "declared_true_number": f"{n}/4",
           "declared_current": current, "entries": entries,
           "synthetic": False,
           "ledger_hash": ledger_check.ledger_hash(entries)}
    rec.update(kw)
    return rec


class LedgerCheckTest(unittest.TestCase):
    def ok(self, rec, **kw):
        r = ledger_check.check(rec, as_of=AS_OF, **kw)
        self.assertTrue(r["ok"], r)
        self.assertFalse(r["flips_true_number"])
        self.assertIsNone(r["price"])
        return r

    def bad(self, rec, needle, **kw):
        r = ledger_check.check(rec, as_of=AS_OF, **kw)
        self.assertFalse(r["ok"], r)
        self.assertIn(needle, " ".join(r["issues"]))
        return r

    def test_valid_zero_of_four(self):
        r = self.ok(ledger(four()))
        self.assertEqual(r["true_number"], "0/4")

    def test_valid_one_pass_derived(self):
        r = self.ok(ledger(four(sync_handler_enable="pass")))
        self.assertEqual(r["true_number"], "1/4")

    def test_empty_no_ledger(self):
        r = ledger_check.check(None, as_of=AS_OF)
        self.assertEqual(r["verdict"], "no_ledger")
        self.assertFalse(r["ok"])

    def test_inflated_declared_pass_rejected(self):
        self.bad(ledger(four(), declared_pass_count=4,
                        declared_true_number="4/4"), "不对平")

    def test_hidden_pass_rejected(self):
        self.bad(ledger(four(sync_handler_enable="pass"),
                        declared_pass_count=0,
                        declared_true_number="0/4"), "不对平")

    def test_missing_proof_rejected(self):
        self.bad(ledger(four()[:3]), "缺登记")

    def test_pass_without_evidence_rejected(self):
        es = four(sync_handler_enable="pass")
        es[0]["evidence_sha256"] = None
        self.bad(ledger(es), "evidence_sha256")

    def test_reserved_pass_without_approval_rejected(self):
        es = four(decrypt_verify="pass")
        es[1]["approval_ref"] = None
        self.bad(ledger(es), "approval_ref")

    def test_self_certification_rejected(self):
        es = four()
        es[0]["checker"] = "deeprhys-chair"
        self.bad(ledger(es), "自证")

    def test_blocked_without_blocker_rejected(self):
        es = four(sync_handler_enable="blocked")
        es[0]["blocker"] = "tbd"
        self.bad(ledger(es), "blocker")

    def test_seq_gap_and_time_regression_rejected(self):
        es = four()
        es[2]["seq"] = 9
        self.bad(ledger(es), "seq")
        es = four()
        es[3]["checked_at"] = "2026-12-24T09:00:00+08:00"
        self.bad(ledger(es), "倒流")

    def test_tampered_hash_rejected(self):
        rec = ledger(four())
        rec["entries"][0]["status"] = "pass"
        self.bad(rec, "ledger_hash")

    def test_latest_entry_wins_regression_recorded(self):
        es = four(sync_handler_enable="pass")
        es.append(entry(5, "sync_handler_enable", "not_pass",
                        checked_at="2026-12-24T15:00:00+08:00"))
        r = self.ok(ledger(es))
        self.assertEqual(r["true_number"], "0/4")

    def test_stale_ledger_not_current(self):
        es = [dict(e, checked_at="2026-11-01T10:00:00+08:00")
              for e in four()]
        r = ledger_check.check(ledger(es), as_of=AS_OF)
        self.assertEqual(r["verdict"], "stale_ledger")
        self.assertFalse(r["ok"])

    def test_synthetic_and_credential_rejected(self):
        r = self.bad(ledger(four(), synthetic=True), "synthetic")
        self.assertEqual(r["verdict"], "synthetic")
        rec = ledger(four())
        rec["entries"][0]["passphrase"] = "x"
        r = ledger_check.check(rec, as_of=AS_OF)
        self.assertFalse(r["ok"])
        self.assertIn("passphrase", " ".join(r["issues"]))
        self.assertNotIn('"x"', " ".join(r["issues"]))


if __name__ == "__main__":
    unittest.main()
