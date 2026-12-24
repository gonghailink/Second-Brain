import hashlib
import json
import unittest

from temporal_check import check_register


def run(**kw):
    base = {"run_id": "semantic-temporal-1", "case_ref": "case-a",
            "measured_at": "2026-12-24T23:00:00+08:00",
            "cohort_hash": "a" * 64, "status": "completed",
            "should_flip": 20, "flipped": 19,
            "should_stay": 20, "stayed": 20,
            "declared_missed_flip_rate": 0.05,
            "declared_false_flip_rate": 0.0,
            "target_missed_flip_rate": 0.1,
            "target_false_flip_rate": 0.1,
            "meets_target": True}
    base.update(kw)
    return base


def reg(runs, **kw):
    r = {"runs": runs, "declared_total": len(runs), "price": None,
         "flips_true_number": False}
    r["temporal_hash"] = hashlib.sha256(
        json.dumps(runs, sort_keys=True, ensure_ascii=False).encode()
    ).hexdigest()
    r.update(kw)
    return r


class TemporalTest(unittest.TestCase):
    def test_valid(self):
        self.assertEqual(check_register(reg([run()]))["status"], "valid")

    def test_empty(self):
        out = check_register({})
        self.assertEqual(out["status"], "no_temporal_record")
        self.assertEqual(out["true_number"], "0/68")
        self.assertFalse(out["flips_true_number"])

    def test_rate_mismatch(self):
        out = check_register(reg([run(declared_missed_flip_rate=0.5)]))
        self.assertEqual(out["status"], "invalid")

    def test_small_sample_cannot_claim(self):
        out = check_register(reg([run(should_flip=5, flipped=5,
                                      declared_missed_flip_rate=0.0)]))
        self.assertEqual(out["status"], "invalid")

    def test_hidden_meets(self):
        out = check_register(reg([run(meets_target=False)]))
        self.assertEqual(out["status"], "invalid")

    def test_failed_attention(self):
        r = run(status="failed", reason="engine down", should_flip=None,
                flipped=None, should_stay=None, stayed=None,
                declared_missed_flip_rate=None,
                declared_false_flip_rate=None, meets_target=None)
        out = check_register(reg([r]))
        self.assertEqual(out["status"], "temporal_attention")
        self.assertEqual(out["attention_ids"], ["semantic-temporal-1"])

    def test_forbidden_field(self):
        out = check_register(reg([run(query_text="x")]))
        self.assertEqual(out["status"], "invalid")

    def test_duplicate_cohort(self):
        r2 = run(run_id="semantic-temporal-2", case_ref="case-b",
                 measured_at="2026-12-24T23:10:00+08:00")
        out = check_register(reg([run(), r2]))
        self.assertEqual(out["status"], "invalid")

    def test_bool_count(self):
        out = check_register(reg([run(flipped=True)]))
        self.assertEqual(out["status"], "invalid")

    def test_price_and_flips(self):
        self.assertEqual(check_register(reg([run()], price=1))["status"],
                         "invalid")
        self.assertEqual(
            check_register(reg([run()], flips_true_number=True))["status"],
            "invalid")

    def test_hash_mismatch(self):
        out = check_register(reg([run()], temporal_hash="0" * 64))
        self.assertEqual(out["status"], "invalid")


if __name__ == "__main__":
    unittest.main()
