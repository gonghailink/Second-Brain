#!/usr/bin/env python3
import copy, hashlib, sys, unittest
from datetime import datetime, timezone
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import input_check as ic

NOW = datetime(2026, 12, 24, 21, 0, tzinfo=timezone.utc)
SCOPES = ["personal", "company", "listed", "national"]


def h(s):
    return hashlib.sha256(s.encode()).hexdigest()


def entry(i, q, scope, kind):
    data = kind in ic.DATA_KINDS
    return {"input_id": f"I{i}", "question_id": q, "scope": scope,
            "kind": kind, "item_hash": h(f"item-{i}"), "item_bytes": 100 + i,
            "language": "zh-CN", "source_ref": f"S{i}" if data else None,
            "prepared_by": "liudi-seat",
            "prepared_at": "2026-12-24T10:00:00+00:00",
            "verified_by": "sentinel",
            "verified_at": "2026-12-24T11:00:00+00:00",
            "frozen_at": "2026-12-24T12:00:00+00:00",
            "expires_at": "2026-12-31T00:00:00+00:00" if data else None}


def pack():
    entries, i = [], 0
    for n, scope in enumerate(SCOPES, 1):
        for kind in ("question_prompt", "data_snapshot"):
            i += 1
            entries.append(entry(i, f"Q{n}", scope, kind))
    d = {"set_id": "junshi-blind-v2", "inputs_id": "junshi-blind-v2-inputs-1",
         "declared_at": "2026-12-24T13:00:00+00:00",
         "declared_by": "deeprhys-chair",
         "declared_questions": ["Q1", "Q2", "Q3", "Q4"],
         "entries": entries, "declared_entries": len(entries),
         "declared_total_bytes": sum(e["item_bytes"] for e in entries),
         "root_hash": ic.root_hash(entries), "true_number": "0/31",
         "price": None, "synthetic": False, "flips_true_number": False}
    d["manifest_hash"] = ic.canon_hash(d, "manifest_hash")
    return d


def refix(d):
    d["declared_entries"] = len(d["entries"])
    d["declared_total_bytes"] = sum(
        e["item_bytes"] for e in d["entries"]
        if isinstance(e.get("item_bytes"), int))
    d["root_hash"] = ic.root_hash(d["entries"])
    d["manifest_hash"] = ic.canon_hash(d, "manifest_hash")
    return d


class InputCheckTest(unittest.TestCase):
    def check(self, d, **kw):
        return ic.check_inputs(d, as_of=NOW, **kw)

    def test_valid_pack(self):
        r = self.check(pack())
        self.assertEqual(r["status"], "valid_inputs", r)
        self.assertEqual(r["scopes"], sorted(SCOPES))

    def test_sealed_kind_leak(self):
        d = pack(); d["entries"][0]["kind"] = "rubric"; refix(d)
        r = self.check(d)
        self.assertTrue(any("sealed_input_leak" in e for e in r["errors"]))

    def test_leak_field(self):
        d = pack(); d["entries"][0]["gold_answer_hash"] = h("x"); refix(d)
        r = self.check(d)
        self.assertTrue(any("sealed_leak_fields" in e for e in r["errors"]))

    def test_incomplete_no_data_pending(self):
        d = pack()
        d["entries"] = [e for e in d["entries"]
                        if not (e["question_id"] == "Q1"
                                and e["kind"] == "data_snapshot")]
        refix(d)
        r = self.check(d)
        self.assertEqual(r["status"], "pending")
        self.assertIn("incomplete_input:Q1:no_data", r["pending"])

    def test_scope_missing_pending(self):
        d = pack()
        for e in d["entries"]:
            if e["scope"] == "national":
                e["scope"] = "listed"
        refix(d)
        self.assertIn("scope_missing:national", self.check(d)["pending"])

    def test_scope_mixed_error(self):
        d = pack(); d["entries"][1]["scope"] = "company"; refix(d)
        r = self.check(d)
        self.assertIn("question_scope_mixed:Q1", r["errors"])

    def test_pipeline_self_fed(self):
        d = pack(); d["entries"][0]["prepared_by"] = "junshi-pipeline"
        refix(d)
        r = self.check(d)
        self.assertTrue(any("pipeline_self_fed" in e for e in r["errors"]))

    def test_instruction_not_chair(self):
        d = pack(); d["entries"][0]["kind"] = "system_instruction"; refix(d)
        r = self.check(d)
        self.assertTrue(any("instruction_not_chair" in e
                            for e in r["errors"]))

    def test_self_verified(self):
        d = pack(); d["entries"][0]["verified_by"] = "liudi-seat"; refix(d)
        r = self.check(d)
        self.assertTrue(any("self_verified" in e for e in r["errors"]))

    def test_frozen_after_declared(self):
        d = pack()
        d["entries"][0]["frozen_at"] = "2026-12-24T14:00:00+00:00"
        refix(d)
        r = self.check(d)
        self.assertTrue(any("frozen_after_declared" in e
                            for e in r["errors"]))

    def test_expired_data_pending(self):
        d = pack()
        d["entries"][1]["expires_at"] = "2026-12-24T20:00:00+00:00"
        refix(d)
        r = self.check(d)
        self.assertEqual(r["status"], "pending")
        self.assertTrue(any("input_expired" in p for p in r["pending"]))

    def test_data_without_source_ref(self):
        d = pack(); d["entries"][1]["source_ref"] = None; refix(d)
        r = self.check(d)
        self.assertTrue(any("source_ref_missing" in e for e in r["errors"]))

    def test_duplicate_hash(self):
        d = pack()
        d["entries"][1]["item_hash"] = d["entries"][0]["item_hash"]
        refix(d)
        r = self.check(d)
        self.assertTrue(any("item_hash_duplicate" in e for e in r["errors"]))

    def test_declared_drift(self):
        d = pack(); d["declared_entries"] = 99
        d["manifest_hash"] = ic.canon_hash(d, "manifest_hash")
        r = self.check(d)
        self.assertIn("declared_entries_mismatch", r["errors"])

    def test_synthetic_price_flip(self):
        d = pack(); d["synthetic"] = True; d["price"] = 1
        d["flips_true_number"] = True; refix(d)
        r = self.check(d)
        for code in ("synthetic_not_counted", "price_not_null",
                     "flips_claimed"):
            self.assertIn(code, r["errors"])

    def test_credential_field_rejected(self):
        d = pack(); d["entries"][0]["api_key"] = "x"; refix(d)
        r = self.check(d)
        self.assertTrue(any("credential_or_content" in e
                            for e in r["errors"]))

    def test_empty_pending(self):
        d = pack(); d["entries"] = []; refix(d)
        r = self.check(d)
        self.assertEqual(r["status"], "pending")
        self.assertIn("no_inputs_recorded", r["pending"])


if __name__ == "__main__":
    unittest.main()
