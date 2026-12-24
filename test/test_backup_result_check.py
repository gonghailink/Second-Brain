import copy, hashlib, unittest
from datetime import datetime, timedelta, timezone

import backup_result_check as brc

CST = timezone(timedelta(hours=8))
AS_OF = datetime(2026, 12, 24, 21, 0, tzinfo=CST)


def valid():
    cats = []
    for i, cat in enumerate(brc.CATEGORIES):
        cats.append({"category": cat, "outcome": "ok", "bytes": 1000 + i,
                     "content_sha256": hashlib.sha256(cat.encode()).hexdigest(),
                     "reason_code": None})
    rec = {"result_version": 1, "kind": brc.RESULT_KIND,
           "run_id": "backup-run-2026-12-24-night1",
           "started_at": "2026-12-24T20:00:00+08:00",
           "finished_at": "2026-12-24T20:45:00+08:00",
           "runner": "scheduled-job", "status": "success", "exit_code": 0,
           "categories": cats, "next_action": "none", "synthetic": False}
    return rehash(rec)


def rehash(rec):
    cats = rec["categories"]
    rec["declared_ok_count"] = sum(1 for c in cats if c["outcome"] == "ok")
    rec["declared_failed_count"] = sum(1 for c in cats
                                       if c["outcome"] == "failed")
    rec["declared_skipped_count"] = sum(1 for c in cats
                                        if c["outcome"] == "skipped")
    rec["declared_total_bytes"] = sum(c["bytes"] for c in cats
                                      if c["outcome"] == "ok"
                                      and isinstance(c.get("bytes"), int))
    rec["declared_duration_seconds"] = 2700
    rec["result_hash"] = brc.result_hash(rec)
    return rec


def make_partial():
    rec = valid()
    rec["categories"][0].update(outcome="failed", bytes=0,
                                content_sha256=None,
                                reason_code="network_error")
    rec.update(status="partial", exit_code=1, next_action="retry_failed")
    return rehash(rec)


class ResultCheck(unittest.TestCase):
    def chk(self, rec, **kw):
        return brc.check(rec, as_of=AS_OF, **kw)

    def test_valid_success(self):
        r = self.chk(valid())
        self.assertTrue(r["ok"], r)
        self.assertEqual(r["verdict"], "result_success")
        self.assertFalse(r["flips_true_number"])
        self.assertFalse(r["restorable"])
        self.assertIsNone(r["price"])

    def test_empty_no_result(self):
        r = self.chk(None)
        self.assertEqual(r["verdict"], "no_result")
        self.assertFalse(r["ok"])

    def test_synthetic_never_counts(self):
        rec = valid(); rec["synthetic"] = True; rehash(rec)
        self.assertEqual(self.chk(rec)["verdict"], "synthetic")

    def test_partial_valid(self):
        r = self.chk(make_partial())
        self.assertTrue(r["ok"], r)
        self.assertEqual(r["verdict"], "result_partial")
        self.assertEqual(r["failed_categories"], ["brain_db"])

    def test_partial_claimed_success_rejected(self):
        rec = make_partial(); rec["status"] = "success"; rehash(rec)
        self.assertFalse(self.chk(rec)["ok"])

    def test_skipped_not_success(self):
        rec = valid()
        rec["categories"][1].update(outcome="skipped", bytes=0,
                                    content_sha256=None,
                                    reason_code="no_change")
        rehash(rec)
        r = self.chk(rec)
        self.assertFalse(r["ok"])
        self.assertEqual(r["derived_status"], "partial")

    def test_all_failed_valid(self):
        rec = valid()
        for c in rec["categories"]:
            c.update(outcome="failed", bytes=0, content_sha256=None,
                     reason_code="timeout")
        rec.update(status="failed", exit_code=2, next_action="escalate")
        r = self.chk(rehash(rec))
        self.assertTrue(r["ok"], r)
        self.assertEqual(r["verdict"], "result_failed")

    def test_all_failed_claimed_partial_rejected(self):
        rec = valid()
        for c in rec["categories"]:
            c.update(outcome="failed", bytes=0, content_sha256=None,
                     reason_code="timeout")
        rec.update(status="partial", exit_code=1,
                   next_action="retry_failed")
        self.assertFalse(self.chk(rehash(rec))["ok"])

    def test_success_nonzero_exit_rejected(self):
        rec = valid(); rec["exit_code"] = 1; rehash(rec)
        self.assertFalse(self.chk(rec)["ok"])

    def test_partial_zero_exit_rejected(self):
        rec = make_partial(); rec["exit_code"] = 0; rehash(rec)
        self.assertFalse(self.chk(rec)["ok"])

    def test_success_next_action_must_none(self):
        rec = valid(); rec["next_action"] = "retry_failed"; rehash(rec)
        self.assertFalse(self.chk(rec)["ok"])

    def test_failed_without_reason_rejected(self):
        rec = make_partial(); rec["categories"][0]["reason_code"] = None
        rehash(rec)
        self.assertFalse(self.chk(rec)["ok"])

    def test_failed_with_sha_rejected(self):
        rec = make_partial()
        rec["categories"][0]["content_sha256"] = "a" * 64
        rehash(rec)
        self.assertFalse(self.chk(rec)["ok"])

    def test_missing_category_rejected(self):
        rec = valid(); rec["categories"] = rec["categories"][:-1]; rehash(rec)
        self.assertFalse(self.chk(rec)["ok"])

    def test_duplicate_category_rejected(self):
        rec = valid()
        rec["categories"][1]["category"] = rec["categories"][0]["category"]
        rehash(rec)
        self.assertFalse(self.chk(rec)["ok"])

    def test_duplicate_sha_rejected(self):
        rec = valid()
        rec["categories"][1]["content_sha256"] = \
            rec["categories"][0]["content_sha256"]
        rehash(rec)
        self.assertFalse(self.chk(rec)["ok"])

    def test_declared_count_drift(self):
        rec = valid(); rec["declared_ok_count"] = 99
        rec["result_hash"] = brc.result_hash(rec)
        self.assertFalse(self.chk(rec)["ok"])

    def test_duration_drift(self):
        rec = valid(); rec["declared_duration_seconds"] = 60
        rec["result_hash"] = brc.result_hash(rec)
        self.assertFalse(self.chk(rec)["ok"])

    def test_hash_tamper(self):
        rec = valid(); rec["categories"][0]["bytes"] += 1
        self.assertFalse(self.chk(rec)["ok"])

    def test_stale_result(self):
        r = brc.check(valid(), as_of=AS_OF + timedelta(days=30))
        self.assertEqual(r["verdict"], "stale_result")

    def test_credential_field_rejected_no_echo(self):
        rec = valid(); rec["api_key"] = "secret-value-xyz"
        r = self.chk(rec)
        self.assertFalse(r["ok"])
        self.assertNotIn("secret-value-xyz", str(r))

    def test_outputs_cross_check_ok(self):
        rec = valid()
        outs = [{"category": c["category"], "bytes": c["bytes"],
                 "content_sha256": c["content_sha256"]}
                for c in rec["categories"]]
        self.assertTrue(self.chk(rec, outputs=outs)["ok"])

    def test_outputs_drift_rejected(self):
        rec = valid()
        outs = [{"category": c["category"], "bytes": c["bytes"] + 1,
                 "content_sha256": c["content_sha256"]}
                for c in rec["categories"]]
        self.assertFalse(self.chk(rec, outputs=outs)["ok"])

    def test_failed_in_outputs_rejected(self):
        rec = make_partial()
        outs = [{"category": "brain_db", "bytes": 10,
                 "content_sha256": "b" * 64}]
        self.assertFalse(self.chk(rec, outputs=outs)["ok"])


if __name__ == "__main__":
    unittest.main()
