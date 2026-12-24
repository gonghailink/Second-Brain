import copy, hashlib, unittest
from datetime import datetime, timezone
import output_check as oc

NOW = datetime(2026, 12, 24, 21, 0, tzinfo=timezone.utc)
H = lambda s: hashlib.sha256(s.encode()).hexdigest()
SCOPES = ["personal", "company", "listed", "national"]


def entry(i):
    return {"output_id": f"O{i}", "question_id": f"Q{i}",
            "scope": SCOPES[i - 1], "status": "final",
            "sections": list(oc.SECTIONS), "answer_hash": H(f"ans{i}"),
            "answer_bytes": 4000 + i, "language": "zh", "confidence": 0.7,
            "claims_count": 6, "numeric_claims": 2,
            "tagged_numeric_claims": 2, "produced_by": "junshi-pipeline",
            "produced_at": "2026-12-24T20:00:00+08:00",
            "reviewed_by": "sentinel",
            "reviewed_at": "2026-12-24T20:30:00+08:00",
            "withdraw_reason_hash": None}


def valid():
    es = [entry(i) for i in range(1, 5)]
    d = {"set_id": "junshi-blind-v2", "outputs_id": "junshi-blind-v2-outputs-1",
         "declared_at": "2026-12-24T20:45:00+08:00",
         "declared_by": "deeprhys-chair",
         "declared_questions": ["Q1", "Q2", "Q3", "Q4"],
         "input_pack_hash": H("inputs"), "entries": es,
         "declared_entries": 4, "declared_final": 4,
         "declared_total_bytes": sum(e["answer_bytes"] for e in es),
         "root_hash": oc.root_hash(es), "true_number": "0/31",
         "price": None, "synthetic": False, "flips_true_number": False}
    d["manifest_hash"] = oc.canon_hash(d, "manifest_hash")
    return d


def reseal(d):
    d["declared_entries"] = len(d["entries"])
    d["declared_final"] = sum(1 for e in d["entries"]
                              if e["status"] == "final")
    d["declared_total_bytes"] = sum(e["answer_bytes"] for e in d["entries"])
    d["root_hash"] = oc.root_hash(d["entries"])
    d["manifest_hash"] = oc.canon_hash(d, "manifest_hash")
    return d


class OutputCheck(unittest.TestCase):
    def chk(self, d, **kw):
        return oc.check_outputs(d, as_of=NOW, **kw)

    def test_valid(self):
        r = self.chk(valid())
        self.assertEqual(r["status"], "valid_outputs", r)
        self.assertEqual((r["final"], r["true_number"]), (4, "0/31"))

    def test_missing_final_pending(self):
        d = valid(); d["entries"] = d["entries"][:3]; reseal(d)
        r = self.chk(d)
        self.assertEqual(r["status"], "pending")
        self.assertIn("no_final_output:Q4", r["pending"])

    def test_two_finals_invalid(self):
        d = valid(); e = copy.deepcopy(d["entries"][0])
        e["output_id"] = "O9"; e["answer_hash"] = H("ans9")
        d["entries"].append(e); reseal(d)
        self.assertIn("multiple_final_outputs:Q1:2", self.chk(d)["errors"])

    def test_final_missing_section(self):
        d = valid(); d["entries"][0]["sections"].remove("falsification")
        reseal(d)
        self.assertTrue(any(x.startswith("final_sections_missing:O1")
                            for x in self.chk(d)["errors"]))

    def test_draft_incomplete_pending_not_invalid(self):
        d = valid(); e = copy.deepcopy(d["entries"][0])
        e.update(output_id="O9", answer_hash=H("draft"), status="draft",
                 sections=["conclusion"])
        d["entries"].append(e); reseal(d)
        r = self.chk(d)
        self.assertEqual(r["status"], "pending")
        self.assertTrue(any(x.startswith("draft_incomplete:O9")
                            for x in r["pending"]))

    def test_untagged_numeric_rejected(self):
        d = valid(); d["entries"][0]["tagged_numeric_claims"] = 1; reseal(d)
        self.assertIn("untagged_numeric_claims:O1:1", self.chk(d)["errors"])

    def test_confidence_bounds(self):
        for bad in (1.0, 0, 0.99):
            d = valid(); d["entries"][0]["confidence"] = bad; reseal(d)
            self.assertEqual(self.chk(d)["status"], "invalid", bad)

    def test_producer_and_reviewer(self):
        d = valid(); d["entries"][0]["produced_by"] = "liudi-seat"; reseal(d)
        self.assertIn("producer_not_pipeline:O1", self.chk(d)["errors"])
        d = valid(); d["entries"][0]["reviewed_by"] = "junshi-pipeline"
        reseal(d)
        self.assertIn("reviewer_not_independent_seat:O1",
                      self.chk(d)["errors"])

    def test_plaintext_and_credential_rejected(self):
        d = valid(); d["entries"][0]["answer_text"] = "x"; reseal(d)
        self.assertTrue(any(x.startswith("credential_or_content_fields")
                            for x in self.chk(d)["errors"]))

    def test_duplicate_hash_rejected(self):
        d = valid()
        d["entries"][1]["answer_hash"] = d["entries"][0]["answer_hash"]
        reseal(d)
        self.assertIn("answer_hash_duplicate:O2", self.chk(d)["errors"])

    def test_withdrawn_needs_reason(self):
        d = valid(); e = copy.deepcopy(d["entries"][0])
        e.update(output_id="O9", answer_hash=H("wd"), status="withdrawn")
        d["entries"].append(e); reseal(d)
        self.assertIn("withdraw_reason_missing:O9", self.chk(d)["errors"])
        d["entries"][-1]["withdraw_reason_hash"] = H("reason"); reseal(d)
        self.assertEqual(self.chk(d)["status"], "valid_outputs")

    def test_timing_order(self):
        d = valid()
        d["entries"][0]["reviewed_at"] = "2026-12-24T19:00:00+08:00"
        reseal(d)
        self.assertIn("reviewed_before_produced:O1", self.chk(d)["errors"])

    def test_declared_drift_and_tamper(self):
        d = valid(); d["declared_final"] = 3
        d["manifest_hash"] = oc.canon_hash(d, "manifest_hash")
        self.assertIn("declared_final_mismatch", self.chk(d)["errors"])
        d = valid(); d["entries"][0]["confidence"] = 0.8
        self.assertIn("manifest_hash_mismatch", self.chk(d)["errors"])

    def test_synthetic_price_flip_rejected(self):
        for k, v in (("synthetic", True), ("price", 1),
                     ("flips_true_number", True), ("true_number", "1/31")):
            d = valid(); d[k] = v
            d["manifest_hash"] = oc.canon_hash(d, "manifest_hash")
            self.assertEqual(self.chk(d)["status"], "invalid", k)

    def test_inputs_cross_check_drift(self):
        inputs = {"declared_questions": ["Q1"], "manifest_hash": H("other"),
                  "entries": []}
        r = self.chk(valid(), inputs=inputs)
        self.assertIn("questions_drift_from_inputs", r["errors"])
        self.assertIn("input_pack_hash_drift", r["errors"])


if __name__ == "__main__":
    unittest.main()
