import hashlib, unittest
from datetime import datetime, timedelta, timezone

import backup_appeal_check as bac

CST = timezone(timedelta(hours=8))
AS_OF = datetime(2026, 12, 24, 21, 0, tzinfo=CST)


def sha(text):
    return hashlib.sha256(text.encode()).hexdigest()


def valid():
    rec = {"appeal_version": 1, "kind": bac.APPEAL_KIND,
           "appeal_id": "backup-appeal-2026-12-24-night1",
           "verdict_id": "backup-verdict-2026-12-23-night1",
           "verdict_hash": sha("verdict-v1"),
           "appealed_verdict": "pending",
           "verdict_at": "2026-12-23T20:30:00+08:00",
           "appealed_proofs": ["decrypt_verify"],
           "grounds": ["reserved_approval_obtained"],
           "appellant": "liudi-seat",
           "original_adjudicator": "deeprhys-chair",
           "reviewer": "sentinel",
           "filed_at": "2026-12-24T09:00:00+08:00",
           "new_evidence": [{"proof": "decrypt_verify",
                             "evidence_sha256": sha("approval"),
                             "checked_at": "2026-12-24T08:00:00+08:00"}],
           "status": "pending", "decided_at": None,
           "decision_reason_code": None, "next_action": "wait_review",
           "public_claim": False, "synthetic": False}
    return rehash(rec)


def rehash(rec):
    rec["declared_appealed_count"] = len(rec["appealed_proofs"])
    rec["declared_evidence_count"] = len(rec["new_evidence"])
    rec["appeal_hash"] = bac.appeal_hash(rec)
    return rec


def decided(status, reason, nxt):
    rec = valid()
    rec.update(status=status, decided_at="2026-12-24T15:00:00+08:00",
               decision_reason_code=reason, next_action=nxt)
    return rehash(rec)


class AppealCheck(unittest.TestCase):
    def chk(self, rec, **kw):
        return bac.check(rec, as_of=AS_OF, **kw)

    def test_valid_pending(self):
        r = self.chk(valid())
        self.assertTrue(r["ok"], r)
        self.assertEqual(r["verdict"], "appeal_pending")
        self.assertFalse(r["flips_true_number"])
        self.assertFalse(r["overturns_verdict"])
        self.assertFalse(r["restorable"])
        self.assertIsNone(r["price"])

    def test_valid_outcomes(self):
        r = self.chk(decided("overturned", "new_evidence_accepted",
                             "re_adjudicate"))
        self.assertTrue(r["ok"], r)
        self.assertEqual(r["verdict"], "appeal_overturned")
        self.assertTrue(self.chk(decided(
            "upheld", "insufficient_evidence", "wait_approval"))["ok"])
        self.assertTrue(self.chk(decided(
            "withdrawn", "appellant_withdrew",
            "follow_original_verdict"))["ok"])

    def test_no_appeal_and_synthetic(self):
        self.assertEqual(self.chk(None)["verdict"], "no_appeal")
        rec = valid()
        rec["synthetic"] = True
        r = self.chk(rehash(rec))
        self.assertFalse(r["ok"])
        self.assertEqual(r["verdict"], "synthetic")

    def test_pass_verdict_not_appealable(self):
        rec = valid()
        rec["appealed_verdict"] = "pass"
        self.assertFalse(self.chk(rehash(rec))["ok"])

    def test_appeal_window(self):
        rec = valid()
        rec["verdict_at"] = "2026-12-01T20:30:00+08:00"
        rec["verdict_id"] = "backup-verdict-2026-12-01-night1"
        self.assertFalse(self.chk(rehash(rec))["ok"])  # 逾期
        rec = valid()
        rec["filed_at"] = "2026-12-23T20:30:00+08:00"
        rec["appeal_id"] = "backup-appeal-2026-12-23-night1"
        self.assertFalse(self.chk(rehash(rec))["ok"])  # 未判先诉

    def test_three_seats_distinct(self):
        for field in ("reviewer", "original_adjudicator"):
            rec = valid()
            rec[field] = "liudi-seat"
            self.assertFalse(self.chk(rehash(rec))["ok"], field)
        rec = valid()
        rec["reviewer"] = "deeprhys-chair"
        self.assertFalse(self.chk(rehash(rec))["ok"])

    def test_evidence_grounds_need_fresh_evidence(self):
        rec = valid()
        rec["new_evidence"] = []
        self.assertFalse(self.chk(rehash(rec))["ok"])  # 空口
        rec = valid()
        rec["new_evidence"][0]["checked_at"] = "2026-12-23T10:00:00+08:00"
        self.assertFalse(self.chk(rehash(rec))["ok"])  # 旧证据冒充新
        rec = valid()
        rec["grounds"] = ["evidence_misread"]
        rec["new_evidence"] = []
        self.assertTrue(self.chk(rehash(rec))["ok"])  # 误读可无新证据

    def test_evidence_scope_and_sha_rules(self):
        rec = valid()
        rec["new_evidence"][0]["proof"] = "keep2_delete"
        self.assertFalse(self.chk(rehash(rec))["ok"])  # 未申诉的证
        rec = valid()
        rec["appealed_proofs"] = ["decrypt_verify", "keep2_delete"]
        rec["new_evidence"].append(
            {"proof": "keep2_delete",
             "evidence_sha256": sha("approval"),
             "checked_at": "2026-12-24T08:30:00+08:00"})
        self.assertFalse(self.chk(rehash(rec))["ok"])  # 同哈希复用
        rec = valid()
        rec["new_evidence"][0]["evidence_sha256"] = sha("verdict-v1")
        self.assertFalse(self.chk(rehash(rec))["ok"])  # 等于判定哈希

    def test_status_bites(self):
        rec = decided("overturned", "grounds_accepted", "accept_review")
        self.assertFalse(self.chk(rec)["ok"])  # 成立不许直接判过
        rec = valid()
        rec["decided_at"] = "2026-12-24T15:00:00+08:00"
        self.assertFalse(self.chk(rehash(rec))["ok"])  # pending 带决定时刻
        rec = decided("upheld", "grounds_accepted", "escalate")
        self.assertFalse(self.chk(rec)["ok"])  # 理由与状态不配
        rec = decided("upheld", "grounds_rejected", "escalate")
        rec["decided_at"] = "2027-02-01T15:00:00+08:00"
        self.assertFalse(self.chk(rehash(rec))["ok"])  # 决定超窗

    def test_public_claim_always_false(self):
        rec = decided("overturned", "grounds_accepted", "re_adjudicate")
        rec["public_claim"] = True
        self.assertFalse(self.chk(rehash(rec))["ok"])

    def test_stale_pending(self):
        r = bac.check(valid(), as_of=AS_OF + timedelta(days=15))
        self.assertFalse(r["ok"])
        self.assertEqual(r["verdict"], "stale_appeal")

    def test_declared_counts_and_hash_drift(self):
        rec = valid()
        rec["declared_evidence_count"] = 0
        rec["appeal_hash"] = bac.appeal_hash(rec)
        self.assertFalse(self.chk(rec)["ok"])
        rec = valid()
        rec["reviewer"] = "sentinel"
        rec["grounds"] = ["new_evidence"]
        self.assertFalse(self.chk(rec)["ok"])  # hash 未复算

    def test_credential_field_rejected_not_echoed(self):
        rec = valid()
        rec["new_evidence"][0]["api_key"] = "should-not-echo"
        r = self.chk(rec)
        self.assertFalse(r["ok"])
        self.assertNotIn("should-not-echo", str(r))

    def test_verdict_cross_check(self):
        verdict = {"verdict_id": "backup-verdict-2026-12-23-night1",
                   "verdict_hash": sha("verdict-v1"), "verdict": "pending",
                   "adjudicated_at": "2026-12-23T20:30:00+08:00",
                   "adjudicator": "deeprhys-chair",
                   "proofs": [{"proof": "sync_handler_enable",
                               "status": "pass"},
                              {"proof": "decrypt_verify",
                               "status": "pending"},
                              {"proof": "keep2_delete", "status": "pass"},
                              {"proof": "version_deploy", "status": "pass"}]}
        self.assertTrue(self.chk(valid(), verdict=verdict)["ok"])
        verdict["verdict_hash"] = sha("verdict-v2")
        self.assertFalse(self.chk(valid(), verdict=verdict)["ok"])
        verdict["verdict_hash"] = sha("verdict-v1")
        verdict["proofs"][1]["status"] = "pass"
        self.assertFalse(self.chk(valid(), verdict=verdict)["ok"])


if __name__ == "__main__":
    unittest.main()
