import hashlib, unittest
from datetime import datetime, timezone
import capability_check as cap
import evidence_check as ev

NOW = datetime(2026, 12, 24, 20, 0, tzinfo=timezone.utc)
H = lambda s: hashlib.sha256(s.encode()).hexdigest()

def entry(cell="P1", kind="answer_excerpt", **kw):
    e = {"cell_id": cell, "question_id": "Q1", "kind": kind,
         "evidence_hash": H(f"{cell}-{kind}"), "evidence_bytes": 2048,
         "store": "github-shelf", "captured_by": "liudi-seat",
         "captured_at": "2026-12-24T18:00:00+08:00",
         "verified_by": "sentinel",
         "verified_at": "2026-12-24T18:30:00+08:00"}
    e.update(kw)
    return e

def bundle(cell="P1"):
    return [entry(cell, "answer_excerpt"), entry(cell, "test_output")]

def make(entries=None):
    entries = bundle() + bundle("G2") if entries is None else entries
    # G2 bundle reuses Q1; fine without registry cross-check
    d = {"set_id": "junshi-blind-v2",
         "evidence_id": "junshi-blind-v2-evidence-1",
         "declared_at": "2026-12-24T19:00:00+08:00",
         "declared_by": "deeprhys-chair", "entries": entries,
         "declared_entries": len(entries),
         "declared_cells": len({e["cell_id"] for e in entries
                                if isinstance(e, dict)}),
         "declared_kinds": len({e["kind"] for e in entries
                                if isinstance(e, dict)
                                and e.get("kind") in ev.EVIDENCE_KINDS}),
         "root_hash": ev.root_hash(entries),
         "true_number": "0/31", "price": None}
    d["manifest_hash"] = ev.canon_hash(d, "manifest_hash")
    return d

def fix(d):
    d["root_hash"] = ev.root_hash(d["entries"])
    d["manifest_hash"] = ev.canon_hash(d, "manifest_hash")
    return d

def registry():
    qmap = {cap.CELLS[i]: [f"Q{i + 1}"] for i in range(10)}
    cells = []
    for cid in cap.CELLS:
        cells.append({"cell_id": cid, "group": cid[0],
                      "name": f"cell-{cid}", "definition": f"def-{cid}",
                      "question_ids": qmap.get(cid, []),
                      "status": "unlit"})
    d = {"set_id": "junshi-blind-v2",
         "registry_id": "junshi-blind-v2-capability-1",
         "registered_by": "deeprhys-chair",
         "registered_at": "2026-12-24T17:00:00+08:00",
         "frozen": True, "frozen_by": "deeprhys-chair",
         "frozen_at": "2026-12-24T17:30:00+08:00",
         "cells": cells, "cells_hash": cap.cells_hash(cells),
         "eligible_cells": 10, "lit_cells": 0,
         "true_number": "0/31", "supersedes": None}
    return d

class T(unittest.TestCase):
    def chk(self, d, **kw):
        return ev.check_evidence(d, as_of=NOW, **kw)

    def test_valid_bundle(self):
        r = self.chk(make())
        self.assertEqual(r["status"], "valid_evidence")
        self.assertEqual((r["entries"], r["cells"], r["kinds"]), (4, 2, 2))
        self.assertEqual(r["lit_cells"], 0)
        self.assertFalse(r["flips_true_number"])

    def test_vocab_pinned(self):
        self.assertTrue(ev.PRIMARY_KINDS < ev.EVIDENCE_KINDS)
        self.assertEqual(len(ev.CELLS), 31)
        self.assertEqual(ev.CELLS, cap.CELL_SET)

    def test_single_kind_and_secondary_only_pending(self):
        r = self.chk(make([entry("P1", "answer_excerpt")]))
        self.assertEqual(r["status"], "pending")
        self.assertIn("cell_single_kind_evidence:P1", r["pending"])
        r = self.chk(make([entry("P1", "score_sheet"),
                           entry("P1", "rubric_note")]))
        self.assertIn("cell_no_primary_evidence:P1", r["pending"])
        self.assertNotIn("cell_single_kind_evidence:P1", r["pending"])

    def test_hash_reuse_across_cells_rejected(self):
        es = bundle("P1") + [entry("G2", "run_log",
                                   evidence_hash=H("P1-answer_excerpt")),
                             entry("G2", "screenshot")]
        e = self.chk(make(es))["errors"]
        self.assertTrue(any("evidence_hash_reused" in x for x in e))

    def test_unknown_cell_question_kind_store(self):
        for kw, tag in [({"cell_id": "Z9"}, "cell_unknown"),
                        ({"question_id": "Q99"}, "question_unknown"),
                        ({"kind": "rumour"}, "kind_unknown"),
                        ({"store": "usb-stick"}, "store_unknown")]:
            es = bundle(); es[0].update(kw)
            e = self.chk(make(es))["errors"]
            self.assertTrue(any(tag in x for x in e), (kw, e))

    def test_separation_and_independent_verification(self):
        es = bundle(); es[0]["verified_by"] = "liudi-seat"
        e = self.chk(make(es))["errors"]
        self.assertTrue(any("self_verified" in x for x in e))
        es = [entry("P1", "answer_excerpt", verified_by="junshi-pipeline"),
              entry("P1", "test_output", verified_by="junshi-pipeline")]
        r = self.chk(make(es))
        self.assertIn("cell_no_independent_verification:P1", r["pending"])
        es = bundle(); es[0]["captured_by"] = "junshi-pipeline"
        e = self.chk(make(es))["errors"]
        self.assertTrue(any("capturer_unknown" in x for x in e))

    def test_chronology_and_bytes(self):
        es = bundle()
        es[0]["verified_at"] = "2026-12-24T17:00:00+08:00"
        self.assertTrue(any("verified_before_captured" in x
                            for x in self.chk(make(es))["errors"]))
        es = bundle(); es[0]["evidence_bytes"] = 0
        self.assertTrue(any("evidence_bytes_bad" in x
                            for x in self.chk(make(es))["errors"]))
        es = bundle(); es[0]["evidence_bytes"] = True
        self.assertTrue(any("evidence_bytes_bad" in x
                            for x in self.chk(make(es))["errors"]))

    def test_capability_mapping_cross_check(self):
        reg = registry()
        self.assertEqual(cap.validate(reg)["status"], "VALID_REGISTRY")
        self.assertEqual(self.chk(make(bundle("P1")),
                                  capability=reg)["status"],
                         "valid_evidence")
        # X3 has no question mapping: evidence via this set is rejected
        e = self.chk(make(bundle("P1") + bundle("X3")),
                     capability=reg)["errors"]
        self.assertTrue(any("question_not_mapped_to_cell:X3" in x
                            for x in e))
        bad = registry(); bad["cells"][0]["status"] = "lit"
        e = self.chk(make(bundle("P1")), capability=bad)["errors"]
        self.assertIn("capability_registry_invalid", e)

    def test_declared_counts_and_tamper(self):
        d = make(); d["declared_cells"] = 9; fix(d)
        self.assertIn("declared_cells_mismatch", self.chk(d)["errors"])
        d = make(); d["entries"][0]["evidence_bytes"] = 1
        e = self.chk(d)["errors"]
        self.assertIn("root_hash_mismatch", e)
        self.assertIn("manifest_hash_mismatch", e)

    def test_synthetic_price_true_content(self):
        d = make(); d["synthetic"] = True; d["price"] = 1
        d["true_number"] = "2/31"; fix(d)
        e = self.chk(d)["errors"]
        self.assertIn("synthetic_not_counted", e)
        self.assertIn("price_not_null", e)
        self.assertIn("true_number_not_0_31", e)
        d = make(); d["entries"][0]["answer_text"] = "x"; fix(d)
        self.assertTrue(any("credential_or_content" in x
                            for x in self.chk(d)["errors"]))

    def test_empty_and_stale_pending(self):
        r = self.chk(make([]))
        self.assertEqual(r["status"], "pending")
        self.assertIn("no_evidence_recorded", r["pending"])
        d = make(); d["declared_at"] = "2026-11-01T19:00:00+08:00"
        for e in d["entries"]:
            e["captured_at"] = "2026-11-01T18:00:00+08:00"
            e["verified_at"] = "2026-11-01T18:30:00+08:00"
        fix(d)
        self.assertIn("stale_evidence_manifest", self.chk(d)["pending"])

    def test_root_hash_order_insensitive(self):
        es = bundle() + bundle("G2")
        self.assertEqual(ev.root_hash(es), ev.root_hash(es[::-1]))

if __name__ == "__main__":
    unittest.main()
