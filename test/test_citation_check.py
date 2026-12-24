import hashlib
import unittest

from citation_check import check_citations, register_digest


def h(text):
    return hashlib.sha256(text.encode()).hexdigest()


def make_citation(cid, claim, source, stance="supports", **over):
    citation = {
        "citation_id": cid,
        "claim_id": claim,
        "source_id": source,
        "source_kind": "official",
        "locator": f"https://example.org/{source}/page",
        "retrieved_at": "2026-12-24T19:00:00+08:00",
        "published_at": "2026-12-20T09:00:00+08:00",
        "quote_sha256": h(f"quote-{cid}"),
        "quote_bytes": 240,
        "stance": stance,
        "language": "zh-CN",
        "original_language": "en",
    }
    citation.update(over)
    return citation


def make_register(citations=None, **over):
    if citations is None:
        citations = [
            make_citation("C001", "CLAIM-1", "src-alpha"),
            make_citation("C002", "CLAIM-1", "src-beta"),
            make_citation("C003", "CLAIM-2", "src-gamma",
                          stance="context"),
        ]
    supported = {c["claim_id"] for c in citations
                 if c.get("stance") == "supports"}
    refuted = {c["claim_id"] for c in citations
               if c.get("stance") == "refutes"}
    register = {
        "citation_register_id": "semantic-citation-register-1",
        "item": "semantic_contrast100",
        "compiled_by": "liudi-seat",
        "compiled_at": "2026-12-24T20:00:00+08:00",
        "verified_by": "sentinel",
        "verified_at": "2026-12-24T20:05:00+08:00",
        "declared_total_citations": len(citations),
        "declared_supported_claims": len(supported),
        "declared_refuted_claims": len(refuted),
        "price": None,
        "citations": citations,
    }
    register.update(over)
    register["register_hash"] = register_digest(register)
    return register


class CitationCheckTest(unittest.TestCase):
    def test_valid_register(self):
        r = check_citations(make_register())
        self.assertEqual(r["verdict"], "citations_valid")
        self.assertEqual(r["supported_claims"], 1)
        self.assertFalse(r["flips_true_number"])
        self.assertEqual(r["true_number"], "0/68")

    def test_no_citations_honest(self):
        r = check_citations(None)
        self.assertEqual(r["verdict"], "no_citations")

    def test_synthetic_never_counts(self):
        r = check_citations(make_register(synthetic=True))
        self.assertEqual(r["verdict"], "synthetic_not_counted")

    def test_conflicted_claim_not_settled(self):
        citations = [
            make_citation("C001", "CLAIM-1", "src-alpha"),
            make_citation("C002", "CLAIM-1", "src-beta",
                          stance="refutes"),
        ]
        r = check_citations(make_register(citations))
        self.assertEqual(r["verdict"], "citations_conflicted")
        self.assertEqual(r["conflicted_claims"], ["CLAIM-1"])

    def test_declared_totals_must_match(self):
        reg = make_register(declared_supported_claims=2)
        r = check_citations(reg)
        self.assertEqual(r["verdict"], "invalid_citations")
        self.assertTrue(any("declared_supported" in e
                            for e in r["errors"]))

    def test_duplicate_triple_rejected(self):
        c = make_citation("C001", "CLAIM-1", "src-alpha")
        dup = dict(c, citation_id="C002")
        r = check_citations(make_register([c, dup]))
        self.assertEqual(r["verdict"], "invalid_citations")

    def test_same_quote_two_sources_rejected(self):
        citations = [
            make_citation("C001", "CLAIM-1", "src-alpha"),
            make_citation("C002", "CLAIM-2", "src-beta",
                          quote_sha256=h("quote-C001")),
        ]
        r = check_citations(make_register(citations))
        self.assertEqual(r["verdict"], "invalid_citations")
        self.assertTrue(any("two sources" in e for e in r["errors"]))

    def test_tracking_locator_rejected(self):
        citations = [make_citation(
            "C001", "CLAIM-1", "src-alpha",
            locator="https://example.org/p?utm_source=x")]
        r = check_citations(make_register(citations))
        self.assertEqual(r["verdict"], "invalid_citations")

    def test_http_locator_rejected(self):
        citations = [make_citation(
            "C001", "CLAIM-1", "src-alpha",
            locator="http://example.org/p")]
        r = check_citations(make_register(citations))
        self.assertEqual(r["verdict"], "invalid_citations")

    def test_retrieved_after_compiled_rejected(self):
        citations = [make_citation(
            "C001", "CLAIM-1", "src-alpha",
            retrieved_at="2026-12-24T21:00:00+08:00")]
        r = check_citations(make_register(citations))
        self.assertEqual(r["verdict"], "invalid_citations")

    def test_published_after_retrieved_rejected(self):
        citations = [make_citation(
            "C001", "CLAIM-1", "src-alpha",
            published_at="2026-12-25T09:00:00+08:00")]
        r = check_citations(make_register(citations))
        self.assertEqual(r["verdict"], "invalid_citations")

    def test_compiler_cannot_self_verify(self):
        r = check_citations(make_register(verified_by="liudi-seat"))
        self.assertEqual(r["verdict"], "invalid_citations")

    def test_unsorted_citations_rejected(self):
        reg = make_register()
        reg["citations"] = list(reversed(reg["citations"]))
        reg["register_hash"] = register_digest(reg)
        r = check_citations(reg)
        self.assertEqual(r["verdict"], "invalid_citations")
        self.assertTrue(any("sorted" in e for e in r["errors"]))

    def test_quote_text_forbidden(self):
        citations = [make_citation("C001", "CLAIM-1", "src-alpha",
                                   quote_text="verbatim")]
        r = check_citations(make_register(citations))
        self.assertEqual(r["verdict"], "invalid_citations")
        self.assertTrue(any("forbidden" in e for e in r["errors"]))

    def test_oversize_quote_rejected(self):
        citations = [make_citation("C001", "CLAIM-1", "src-alpha",
                                   quote_bytes=99999)]
        r = check_citations(make_register(citations))
        self.assertEqual(r["verdict"], "invalid_citations")

    def test_bad_language_rejected(self):
        citations = [make_citation("C001", "CLAIM-1", "src-alpha",
                                   original_language="English")]
        r = check_citations(make_register(citations))
        self.assertEqual(r["verdict"], "invalid_citations")

    def test_claims_cross_check(self):
        reg = make_register()
        r = check_citations(reg, claims=["CLAIM-1", "CLAIM-2"])
        # CLAIM-2 only has a context citation: unsupported.
        self.assertEqual(r["verdict"], "invalid_citations")
        self.assertTrue(any("CLAIM-2" in e for e in r["errors"]))
        r = check_citations(reg, claims=["CLAIM-1"])
        # C003 cites unlisted CLAIM-2.
        self.assertEqual(r["verdict"], "invalid_citations")
        citations = [make_citation("C001", "CLAIM-1", "src-alpha")]
        r = check_citations(make_register(citations),
                            claims=["CLAIM-1"])
        self.assertEqual(r["verdict"], "citations_valid")

    def test_register_edit_breaks_hash(self):
        reg = make_register()
        reg["citations"][0]["stance"] = "context"
        r = check_citations(reg)
        self.assertEqual(r["verdict"], "invalid_citations")
        self.assertTrue(any("register_hash" in e
                            for e in r["errors"]))

    def test_price_must_be_null(self):
        r = check_citations(make_register(price=10))
        self.assertEqual(r["verdict"], "invalid_citations")


if __name__ == "__main__":
    unittest.main()
