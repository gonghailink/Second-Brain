#!/usr/bin/env python3
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from chunk_check import check_chunk, chunk_hash, main

H1, H2, H3 = "a" * 64, "b" * 64, "c" * 64


def run(**over):
    base = {
        "run_id": "semantic-chunk-1",
        "doc_ref": "doc-alpha",
        "chunker_version": "splitter-v2",
        "chunked_at": "2026-12-24T10:00:00+08:00",
        "status": "completed",
        "source_length_chars": 1000,
        "chunk_size_chars": 400,
        "max_overlap_chars": 50,
        "chunks": [
            {"index": 0, "start": 0, "end": 400,
             "chunk_hash": H1, "token_count": 100},
            {"index": 1, "start": 360, "end": 760,
             "chunk_hash": H2, "token_count": 100},
            {"index": 2, "start": 720, "end": 1000,
             "chunk_hash": H3, "token_count": 70},
        ],
        "declared_chunk_count": 3,
        "declared_total_chunk_chars": 1080,
        "declared_total_tokens": 270,
        "contains_credential": False,
        "contains_sealed_answer": False,
    }
    base.update(over)
    return base


def record(runs, **over):
    rec = {"item": "semantic_contrast100", "price": None,
           "runs": runs,
           "declared_total": len(runs),
           "declared_completed": sum(
               1 for r in runs if r.get("status") == "completed"),
           "declared_failed": sum(
               1 for r in runs if r.get("status") == "failed"),
           "declared_skipped": sum(
               1 for r in runs if r.get("status") == "skipped"),
           "chunk_register_hash": chunk_hash(runs)}
    rec.update(over)
    return rec


class ChunkCheckTest(unittest.TestCase):
    def test_valid_full_coverage(self):
        result = check_chunk(record([run()]))
        self.assertEqual(result["verdict"], "chunk_valid")
        self.assertFalse(result["flips_true_number"])
        self.assertEqual(result["true_number"], "0/68")
        self.assertEqual(result["contrast"], "0/100")
        self.assertIsNone(result["price"])

    def test_no_record_is_honest_gap(self):
        self.assertEqual(check_chunk(None)["verdict"],
                         "no_chunk_record")
        self.assertEqual(check_chunk({"runs": []})["verdict"],
                         "no_chunk_record")
        self.assertEqual(main([]), 1)

    def test_synthetic_never_counts(self):
        result = check_chunk({"synthetic": True, "runs": [run()]})
        self.assertEqual(result["verdict"],
                         "synthetic_not_counted")
        self.assertEqual(result["runs"], 0)

    def test_dropped_tail_named(self):
        bad = run()
        bad["chunks"][2]["end"] = 900
        bad["declared_total_chunk_chars"] = 980
        result = check_chunk(record([bad]))
        self.assertEqual(result["verdict"], "invalid")
        self.assertTrue(any("dropped tail" in e
                            for e in result["errors"]))

    def test_head_not_at_zero_rejected(self):
        bad = run()
        bad["chunks"][0]["start"] = 10
        bad["declared_total_chunk_chars"] = 1070
        result = check_chunk(record([bad]))
        self.assertEqual(result["verdict"], "invalid")
        self.assertTrue(any("unsearchable" in e
                            for e in result["errors"]))

    def test_gap_named(self):
        bad = run()
        bad["chunks"][1]["start"] = 450
        bad["chunks"][1]["end"] = 800
        bad["declared_total_chunk_chars"] = 1030
        result = check_chunk(record([bad]))
        self.assertEqual(result["verdict"], "invalid")
        self.assertTrue(any("gap" in e for e in result["errors"]))

    def test_overlap_above_max_rejected(self):
        bad = run()
        bad["chunks"][1]["start"] = 300
        bad["declared_total_chunk_chars"] = 1140
        result = check_chunk(record([bad]))
        self.assertEqual(result["verdict"], "invalid")
        self.assertTrue(any("overlap" in e
                            for e in result["errors"]))

    def test_oversize_chunk_and_bad_config_rejected(self):
        bad = run(chunk_size_chars=300)
        self.assertEqual(check_chunk(record([bad]))["verdict"],
                         "invalid")
        bad = run(max_overlap_chars=400)
        self.assertEqual(check_chunk(record([bad]))["verdict"],
                         "invalid")
        bad = run(source_length_chars=True)
        self.assertEqual(check_chunk(record([bad]))["verdict"],
                         "invalid")

    def test_no_progress_and_duplicate_hash_rejected(self):
        bad = run()
        bad["chunks"][1] = {"index": 1, "start": 0, "end": 400,
                            "chunk_hash": H2, "token_count": 100}
        result = check_chunk(record([bad]))
        self.assertEqual(result["verdict"], "invalid")
        self.assertTrue(any("no progress" in e
                            for e in result["errors"]))
        bad = run()
        bad["chunks"][1]["chunk_hash"] = H1
        result = check_chunk(record([bad]))
        self.assertEqual(result["verdict"], "invalid")
        self.assertTrue(any("re-ingested" in e
                            for e in result["errors"]))

    def test_raw_text_must_not_ride(self):
        bad = run()
        bad["chunks"][0]["text"] = "corpus body"
        result = check_chunk(record([bad]))
        self.assertEqual(result["verdict"], "invalid")
        self.assertNotIn("corpus body", str(result["errors"]))

    def test_declared_totals_recompute(self):
        for field, value in (
                ("declared_chunk_count", 2),
                ("declared_total_chunk_chars", 1000),
                ("declared_total_tokens", 200),
                ("declared_chunk_count", True)):
            result = check_chunk(record([run(**{field: value})]))
            self.assertEqual(result["verdict"], "invalid", field)

    def test_partial_token_counts_rejected(self):
        bad = run(declared_total_tokens=None)
        del bad["chunks"][1]["token_count"]
        result = check_chunk(record([bad]))
        self.assertEqual(result["verdict"], "invalid")
        self.assertTrue(any("all-or-none" in e
                            for e in result["errors"]))

    def test_failed_run_attention_not_valid(self):
        failed = run(status="failed", chunks=None,
                     reason="splitter crashed on table layout",
                     declared_chunk_count=None,
                     declared_total_chunk_chars=None,
                     declared_total_tokens=None)
        result = check_chunk(record([failed]))
        self.assertEqual(result["verdict"], "chunk_attention")
        self.assertEqual(result["attention_ids"],
                         ["semantic-chunk-1"])
        self.assertEqual(result["failed"], 1)

    def test_failed_run_must_not_carry_chunks(self):
        failed = run(status="failed", reason="splitter crashed")
        result = check_chunk(record([failed]))
        self.assertEqual(result["verdict"], "invalid")
        self.assertTrue(any("null chunks" in e
                            for e in result["errors"]))

    def test_same_doc_new_version_ok_same_version_double(self):
        second = run(run_id="semantic-chunk-2",
                     chunker_version="splitter-v3",
                     chunked_at="2026-12-24T11:00:00+08:00")
        self.assertEqual(
            check_chunk(record([run(), second]))["verdict"],
            "chunk_valid")
        second = run(run_id="semantic-chunk-2",
                     chunked_at="2026-12-24T11:00:00+08:00")
        result = check_chunk(record([run(), second]))
        self.assertEqual(result["verdict"], "invalid")
        self.assertTrue(any("double ingestion" in e
                            for e in result["errors"]))

    def test_ids_increasing_and_timestamp_tz(self):
        second = run(run_id="semantic-chunk-1",
                     doc_ref="doc-beta",
                     chunked_at="2026-12-24T11:00:00+08:00")
        self.assertEqual(
            check_chunk(record([run(), second]))["verdict"],
            "invalid")
        result = check_chunk(
            record([run(chunked_at="2026-12-24T10:00:00")]))
        self.assertEqual(result["verdict"], "invalid")
        second = run(run_id="semantic-chunk-2",
                     doc_ref="doc-beta",
                     chunked_at="2026-12-24T09:00:00+08:00")
        self.assertEqual(
            check_chunk(record([run(), second]))["verdict"],
            "invalid")

    def test_counts_and_register_hash_recompute(self):
        result = check_chunk(record([run()],
                                    declared_completed=0))
        self.assertEqual(result["verdict"], "invalid")
        result = check_chunk(record([run()],
                                    declared_total=True))
        self.assertEqual(result["verdict"], "invalid")
        result = check_chunk(
            record([run()], chunk_register_hash="0" * 64))
        self.assertEqual(result["verdict"], "invalid")

    def test_credential_field_rejected_not_echoed(self):
        bad = run()
        bad["api_key"] = "should-not-appear"
        result = check_chunk(record([bad]))
        self.assertEqual(result["verdict"], "invalid")
        self.assertNotIn("should-not-appear",
                         str(result["errors"]))

    def test_price_and_flip_claims_rejected(self):
        self.assertEqual(
            check_chunk(record([run()], price=10))["verdict"],
            "invalid")
        result = check_chunk(
            record([run()], flips_true_number=True))
        self.assertEqual(result["verdict"], "invalid")
        self.assertFalse(result["flips_true_number"])

    def test_explicit_false_flags_required(self):
        for field in ("contains_credential",
                      "contains_sealed_answer"):
            bad = run()
            del bad[field]
            self.assertEqual(
                check_chunk(record([bad]))["verdict"],
                "invalid", field)


if __name__ == "__main__":
    unittest.main()
