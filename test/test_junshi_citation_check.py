import hashlib, unittest
from datetime import datetime, timezone
import citation_check as cc
import retrieval_check as rc

NOW = datetime(2026, 12, 24, 20, 0, tzinfo=timezone.utc)
H = lambda s: hashlib.sha256(s.encode()).hexdigest()

def cite(n, kind="ledger", **kw):
    e = {"claim_id": f"claim-{n}", "claim_hash": H(f"claim-{n}"),
         "source_kind": kind, "source_hash": H("source-" + kind),
         "locator": f"line:{n * 10}-{n * 10 + 5}",
         "quote_hash": H(f"quote-{n}"), "support": "supports",
         "cited_by": "junshi-pipeline",
         "cited_at": "2026-12-24T18:00:00+08:00",
         "verified_by": "sentinel",
         "verified_at": "2026-12-24T18:30:00+08:00"}
    e.update(kw)
    return e

def make(citations=None, factual=None):
    citations = [cite(1), cite(2, "roles")] if citations is None else citations
    claims = {c["claim_id"] for c in citations if isinstance(c, dict)}
    d = {"set_id": "junshi-blind-v2",
         "citation_id": "junshi-blind-v2-citation-1",
         "declared_at": "2026-12-24T19:00:00+08:00",
         "declared_by": "deeprhys-chair", "answer_hash": H("answer"),
         "citations": citations,
         "declared_factual_claims": len(claims) if factual is None else factual,
         "declared_claims": len(claims),
         "declared_citations": len(citations),
         "declared_sources": len({c["source_hash"] for c in citations
                                  if isinstance(c, dict)}),
         "root_hash": cc.root_hash(citations),
         "true_number": "0/31", "price": None}
    d["manifest_hash"] = cc.canon_hash(d, "manifest_hash")
    return d

def fix(d):
    d["root_hash"] = cc.root_hash(d["citations"])
    d["manifest_hash"] = cc.canon_hash(d, "manifest_hash")
    return d

def retrieval():
    entries = []
    for kind in ("ledger", "roles"):
        entries.append({"kind": kind, "source_hash": H("source-" + kind),
                        "source_bytes": 1000, "store": "github-shelf",
                        "holder": "deeprhys-chair",
                        "retrieved_by": "junshi-pipeline",
                        "retrieved_at": "2026-12-24T17:00:00+08:00",
                        "verified_by": "sentinel",
                        "verified_at": "2026-12-24T17:30:00+08:00"})
    d = {"set_id": "junshi-blind-v2",
         "retrieval_id": "junshi-blind-v2-retrieval-1",
         "declared_at": "2026-12-24T17:45:00+08:00",
         "declared_by": "deeprhys-chair", "entries": entries,
         "declared_entries": len(entries), "declared_sources": len(entries),
         "root_hash": rc.root_hash(entries),
         "true_number": "0/31", "price": None}
    d["manifest_hash"] = rc.canon_hash(d, "manifest_hash")
    return d

class T(unittest.TestCase):
    def chk(self, d, **kw):
        return cc.check_citations(d, as_of=NOW, **kw)

    def test_valid_complete(self):
        r = self.chk(make())
        self.assertEqual(r["status"], "valid_citations")
        self.assertEqual((r["claims"], r["citations"], r["sources"]), (2, 2, 2))
        self.assertFalse(r["flips_true_number"])

    def test_vocab_pinned(self):
        self.assertEqual(cc.SEALED_KINDS, rc.SEALED_KINDS)
        self.assertTrue(cc.SEALED_KINDS <= cc.KINDS)

    def test_uncited_factual_pending_not_valid(self):
        r = self.chk(make(factual=3))
        self.assertEqual(r["status"], "pending")
        self.assertIn("uncited_factual_claims:1", r["pending"])
        self.assertIn("declared_factual_claims_undercount",
                      self.chk(make(factual=1))["errors"])

    def test_sealed_kind_and_claim_rejected(self):
        d = make([cite(1, "questions")])
        self.assertTrue(any("sealed_kind_cited" in e
                            for e in self.chk(d)["errors"]))
        d = make(); d["sealed_cited"] = True; fix(d)
        self.assertIn("sealed_citation_claimed", self.chk(d)["errors"])

    def test_locator_and_quote(self):
        for loc in ("todo", "somewhere", "line:", ""):
            d = make([cite(1, locator=loc)])
            self.assertTrue(any("locator_bad" in e
                                for e in self.chk(d)["errors"]), loc)
        d = make([cite(1, quote_hash="nope")])
        self.assertTrue(any("quote_hash_bad" in e
                            for e in self.chk(d)["errors"]))

    def test_support_partial_pending_contradicts_error(self):
        r = self.chk(make([cite(1, support="partial")]))
        self.assertEqual(r["status"], "pending")
        self.assertTrue(any("partial_support" in p for p in r["pending"]))
        d = make([cite(1, support="contradicts")])
        self.assertTrue(any("contradicts_claim" in e
                            for e in self.chk(d)["errors"]))

    def test_duplicate_and_claim_drift(self):
        d = make([cite(1), cite(1)])
        self.assertTrue(any("citation_duplicate" in e
                            for e in self.chk(d)["errors"]))
        d = make([cite(1), cite(1, claim_hash=H("other"),
                             locator="line:99")])
        self.assertTrue(any("claim_hash_drift" in e
                            for e in self.chk(d)["errors"]))

    def test_multi_cite_same_claim_ok(self):
        d = make([cite(1), cite(1, "roles", locator="page:3")])
        r = self.chk(d)
        self.assertEqual(r["status"], "valid_citations")
        self.assertEqual((r["claims"], r["citations"]), (1, 2))

    def test_separation(self):
        d = make([cite(1, verified_by="junshi-pipeline")])
        self.assertTrue(any("self_verified" in e
                            for e in self.chk(d)["errors"]))
        d = make([cite(1, cited_by="liudi-seat")])
        self.assertTrue(any("citer_unknown" in e
                            for e in self.chk(d)["errors"]))

    def test_chronology(self):
        d = make([cite(1, verified_at="2026-12-24T17:00:00+08:00")])
        self.assertTrue(any("verified_before_cited" in e
                            for e in self.chk(d)["errors"]))
        d = make([cite(1, verified_at="2026-12-24T19:30:00+08:00")])
        self.assertTrue(any("verified_after_declared" in e
                            for e in self.chk(d)["errors"]))

    def test_retrieval_cross_check(self):
        self.assertEqual(self.chk(make(), retrieval=retrieval())["status"],
                         "valid_citations")
        d = make([cite(1, source_hash=H("fabricated"))])
        e = self.chk(d, retrieval=retrieval())["errors"]
        self.assertTrue(any("source_not_retrieved" in x for x in e))
        d = make([cite(1, cited_at="2026-12-24T16:00:00+08:00")])
        e = self.chk(d, retrieval=retrieval())["errors"]
        self.assertTrue(any("cited_before_retrieved" in x for x in e))
        d = make([cite(1, source_kind="roles")])  # hash is ledger's
        e = self.chk(d, retrieval=retrieval())["errors"]
        self.assertTrue(any("source_kind_drift" in x for x in e))

    def test_declared_counts_and_tamper(self):
        d = make(); d["declared_citations"] = 9; fix(d)
        self.assertIn("declared_citations_mismatch", self.chk(d)["errors"])
        d = make(); d["citations"][0]["locator"] = "line:1"
        e = self.chk(d)["errors"]
        self.assertIn("root_hash_mismatch", e)
        self.assertIn("manifest_hash_mismatch", e)

    def test_synthetic_price_true_content(self):
        d = make(); d["synthetic"] = True; d["price"] = 1
        d["true_number"] = "1/31"; fix(d)
        e = self.chk(d)["errors"]
        self.assertIn("synthetic_not_counted", e)
        self.assertIn("price_not_null", e)
        self.assertIn("true_number_not_0_31", e)
        d = make(); d["citations"][0]["answer_text"] = "x"; fix(d)
        self.assertTrue(any("credential_or_content" in x
                            for x in self.chk(d)["errors"]))

    def test_empty_and_stale_pending(self):
        r = self.chk(make([]))
        self.assertEqual(r["status"], "pending")
        self.assertIn("no_citation_recorded", r["pending"])
        d = make(); d["declared_at"] = "2026-11-01T19:00:00+08:00"
        for c in d["citations"]:
            c["cited_at"] = "2026-11-01T18:00:00+08:00"
            c["verified_at"] = "2026-11-01T18:30:00+08:00"
        fix(d)
        self.assertIn("stale_citation_manifest", self.chk(d)["pending"])

    def test_root_hash_order_insensitive(self):
        cs = [cite(1), cite(2, "roles")]
        self.assertEqual(cc.root_hash(cs), cc.root_hash(cs[::-1]))

if __name__ == "__main__":
    unittest.main()
