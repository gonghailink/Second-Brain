#!/usr/bin/env python3
import copy, hashlib, unittest
import junshi_questions_check as qc

T0 = "2026-12-24T10:00:00+08:00"
T1 = "2026-12-24T11:00:00+08:00"
T2 = "2026-12-24T12:00:00+08:00"
T3 = "2026-12-24T13:00:00+08:00"
H = lambda s: hashlib.sha256(s.encode()).hexdigest()


def question(n=1, **kw):
    q = {"question_id": f"junshi-question-{n}", "cell": "P1",
         "variant": 1, "topic": "上市公司资金链断裂前兆研判",
         "difficulty": "hard", "question_hash": H(f"q{n}"),
         "question_bytes": 512, "answer_key_hash": H(f"a{n}"),
         "author": "liudi-seat", "authored_at": T0,
         "status": "sealed", "sealed_at": T1, "sealed_by": "sentinel",
         "dispatched_at": None, "dispatched_by": None,
         "recipient": None, "contains_answer_key": False,
         "leaked_to_pipeline": False, "retired_at": None,
         "retired_reason": None}
    q.update(kw)
    return q


def reg(qs=None, **kw):
    qs = qs if qs is not None else [question()]
    r = {"set_id": "junshi-blind-v2",
         "registry_id": "junshi-blind-v2-questions-1",
         "declared_at": T2, "declared_by": "sentinel",
         "questions": qs,
         "declared_counts": {
             "total": len(qs),
             "draft": sum(q["status"] == "draft" for q in qs),
             "sealed": sum(q["status"] == "sealed" for q in qs),
             "dispatched": sum(q["status"] == "dispatched" for q in qs),
             "retired": sum(q["status"] == "retired" for q in qs)},
         "true_number": "0/31", "price": None, "synthetic": False,
         "flips_true_number": False}
    r.update(kw)
    r["registry_hash"] = qc.registry_digest(r)
    return r


class T(unittest.TestCase):
    def bad(self, r, frag):
        res = qc.check_registry(r, as_of=T3)
        self.assertEqual(res["status"], "invalid", res)
        self.assertTrue(any(frag in e for e in res["errors"]),
                        res["errors"])
        self.assertFalse(res["flips_true_number"])
        self.assertIsNone(res["price"])

    def test_valid_sealed(self):
        res = qc.check_registry(reg(), as_of=T3)
        self.assertEqual(res["status"], "valid", res)
        self.assertEqual(res["true_number"], "0/31")

    def test_valid_dispatched(self):
        q = question(status="dispatched", dispatched_at=T2,
                      dispatched_by="deeprhys-chair",
                      recipient="junshi-pipeline")
        self.assertEqual(qc.check_registry(reg([q]), as_of=T3)["status"],
                         "valid")

    def test_draft_pending(self):
        q = question(status="draft", sealed_at=None, sealed_by=None,
                     answer_key_hash=None)
        res = qc.check_registry(reg([q]), as_of=T3)
        self.assertEqual(res["status"], "pending")
        self.assertEqual(res["pending"], ["junshi-question-1"])

    def test_author_must_liudi(self):
        self.bad(reg([question(author="junshi-pipeline")]), "author")

    def test_answer_key_contained_rejected(self):
        self.bad(reg([question(contains_answer_key=True)]),
                 "contains_answer_key")

    def test_leaked_rejected(self):
        self.bad(reg([question(leaked_to_pipeline=True)]), "leaked")

    def test_sealed_needs_answer_hash(self):
        self.bad(reg([question(answer_key_hash=None)]),
                 "answer_key_hash")

    def test_sealed_by_sentinel_only(self):
        self.bad(reg([question(sealed_by="liudi-seat")]), "sealed_by")

    def test_dispatch_recipient_pipeline_only(self):
        q = question(status="dispatched", dispatched_at=T2,
                      dispatched_by="deeprhys-chair",
                      recipient="liudi-seat")
        self.bad(reg([q]), "recipient")

    def test_duplicate_question_hash(self):
        q2 = question(2, cell="P2", question_hash=H("q1"))
        self.bad(reg([question(), q2]), "duplicate question_hash")

    def test_duplicate_cell_variant(self):
        q2 = question(2)
        self.bad(reg([question(), q2]), "duplicate cell+variant")

    def test_counts_mismatch(self):
        r = reg()
        r["declared_counts"]["sealed"] = 0
        r["registry_hash"] = qc.registry_digest(r)
        self.bad(r, "declared_counts.sealed")

    def test_hash_tamper(self):
        r = reg()
        r["questions"][0]["topic"] = "改口后的题目主题文本"
        self.bad(r, "registry_hash")

    def test_credential_field_rejected_not_echoed(self):
        r = reg()
        r["api_token"] = "should-not-echo"
        r["registry_hash"] = qc.registry_digest(r)
        res = qc.check_registry(r, as_of=T3)
        self.assertEqual(res["status"], "invalid")
        self.assertNotIn("should-not-echo", str(res))

    def test_synthetic_and_flip_and_price(self):
        self.bad(reg(synthetic=True), "synthetic")
        self.bad(reg(flips_true_number=True), "flips")
        self.bad(reg(price=9), "price")

    def test_retired_needs_reason(self):
        q = question(status="retired", sealed_at=None, sealed_by=None,
                     retired_at=T2, retired_reason=None)
        self.bad(reg([q]), "retired_reason")

    def test_bool_bytes_rejected(self):
        self.bad(reg([question(question_bytes=True)]), "question_bytes")


if __name__ == "__main__":
    unittest.main()
