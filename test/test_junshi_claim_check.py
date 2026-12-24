import hashlib, unittest
from datetime import datetime, timezone
import claim_check as cl
import citation_check as cc

NOW = datetime(2026, 12, 24, 20, 0, tzinfo=timezone.utc)
H = lambda s: hashlib.sha256(s.encode()).hexdigest()

def claim(n, ctype="factual", **kw):
    e = {"claim_id": f"claim-{n}", "claim_hash": H(f"claim-{n}"),
         "claim_type": ctype, "scope": "company", "confidence": 0.8,
         "material": True, "has_number": False, "number_tagged": False,
         "citation_count": 1, "asserted_by": "junshi-pipeline",
         "asserted_at": "2026-12-24T18:00:00+08:00",
         "reviewed_by": "sentinel",
         "reviewed_at": "2026-12-24T18:30:00+08:00"}
    e.update(kw)
    return e

def make(claims=None):
    claims = [claim(1), claim(2, "inference", premise_claim_ids=["claim-1"],
                              citation_count=0)] if claims is None else claims
    by = {}
    for c in claims:
        if isinstance(c, dict) and c.get("claim_type") in cl.TYPES:
            by[c["claim_type"]] = by.get(c["claim_type"], 0) + 1
    confs = [c["confidence"] for c in claims if isinstance(c, dict)
             and isinstance(c.get("confidence"), (int, float))
             and not isinstance(c.get("confidence"), bool)
             and 0 <= c["confidence"] <= 1]
    d = {"set_id": "junshi-blind-v2",
         "claims_id": "junshi-blind-v2-claims-1",
         "declared_at": "2026-12-24T19:00:00+08:00",
         "declared_by": "deeprhys-chair", "answer_hash": H("answer"),
         "claims": claims, "declared_claims": len(claims),
         "declared_by_type": by,
         "declared_material": sum(1 for c in claims
                                  if isinstance(c, dict)
                                  and c.get("material") is True),
         "declared_mean_confidence": (round(sum(confs) / len(confs), 4)
                                      if confs else None),
         "root_hash": cl.root_hash(claims),
         "true_number": "0/31", "price": None}
    d["manifest_hash"] = cl.canon_hash(d, "manifest_hash")
    return d

def fix(d):
    # 重算声明数后重签, 让单项毛病单独暴露
    m = make(d["claims"])
    for k in ("declared_claims", "declared_by_type", "declared_material",
              "declared_mean_confidence", "root_hash"):
        d[k] = m[k]
    d["manifest_hash"] = cl.canon_hash(d, "manifest_hash")
    return d

def citations():
    e = {"claim_id": "claim-1", "claim_hash": H("claim-1"),
         "source_kind": "ledger", "source_hash": H("source-ledger"),
         "locator": "line:10-15", "quote_hash": H("quote-1"),
         "support": "supports", "cited_by": "junshi-pipeline",
         "cited_at": "2026-12-24T18:00:00+08:00",
         "verified_by": "sentinel",
         "verified_at": "2026-12-24T18:30:00+08:00"}
    d = {"set_id": "junshi-blind-v2",
         "citation_id": "junshi-blind-v2-citation-1",
         "declared_at": "2026-12-24T19:00:00+08:00",
         "declared_by": "deeprhys-chair", "answer_hash": H("answer"),
         "citations": [e], "declared_factual_claims": 1,
         "declared_claims": 1, "declared_citations": 1,
         "declared_sources": 1, "root_hash": cc.root_hash([e]),
         "true_number": "0/31", "price": None}
    d["manifest_hash"] = cc.canon_hash(d, "manifest_hash")
    return d

class T(unittest.TestCase):
    def chk(self, d, **kw):
        return cl.check_claims(d, as_of=NOW, **kw)

    def test_valid_mixed_types(self):
        r = self.chk(make())
        self.assertEqual(r["status"], "valid_claims")
        self.assertEqual(r["by_type"], {"factual": 1, "inference": 1})
        self.assertFalse(r["flips_true_number"])

    def test_untagged_number_is_hallucination_gate(self):
        d = make([claim(1, has_number=True, number_tagged=False)])
        self.assertTrue(any("untagged_number" in e
                            for e in self.chk(d)["errors"]))
        d = make([claim(1, has_number=True, number_tagged=True)])
        self.assertEqual(self.chk(d)["status"], "valid_claims")

    def test_factual_uncited_pending(self):
        r = self.chk(make([claim(1, citation_count=0)]))
        self.assertEqual(r["status"], "pending")
        self.assertIn("factual_uncited:claim-1", r["pending"])

    def test_inference_premises_prior_no_cycle(self):
        for kw, tag in (({}, "inference_without_premises"),
                        ({"premise_claim_ids": ["claim-9"]}, "premise_unknown"),
                        ({"premise_claim_ids": ["claim-2"]}, "premise_self")):
            d = make([claim(1), claim(2, "inference", **kw)])
            self.assertTrue(any(tag in e for e in self.chk(d)["errors"]), tag)
        d = make([claim(1, "inference", premise_claim_ids=["claim-2"]),
                  claim(2)])
        self.assertTrue(any("premise_not_prior" in e
                            for e in self.chk(d)["errors"]))

    def test_opinion_labelled_not_scored_as_fact(self):
        d = make([claim(1, "opinion", citation_count=0)])
        self.assertTrue(any("opinion_unlabelled" in e
                            for e in self.chk(d)["errors"]))
        d = make([claim(1, "opinion", citation_count=0,
                        labelled_opinion=True, scored_as_fact=True)])
        self.assertTrue(any("opinion_scored_as_fact" in e
                            for e in self.chk(d)["errors"]))
        d = make([claim(1, "opinion", citation_count=0,
                        labelled_opinion=True, scored_as_fact=False)])
        self.assertEqual(self.chk(d)["status"], "valid_claims")

    def test_recommendation_condition_and_risk(self):
        d = make([claim(1, "recommendation", citation_count=0)])
        e = self.chk(d)
        self.assertTrue(any("without_condition" in x for x in e["errors"]))
        d = make([claim(1, "recommendation", citation_count=0,
                        condition_hash=H("cond"), risk_disclosed=False)])
        r = self.chk(d)
        self.assertEqual(r["status"], "pending")
        self.assertTrue(any("risk_undisclosed" in p for p in r["pending"]))

    def test_prediction_horizon_and_falsifier(self):
        d = make([claim(1, "prediction", citation_count=0)])
        e = self.chk(d)["errors"]
        self.assertTrue(any("horizon_bad" in x for x in e))
        self.assertTrue(any("without_falsifier" in x for x in e))
        d = make([claim(1, "prediction", citation_count=0, horizon_days=90,
                        falsifier_hash=H("falsifier"))])
        self.assertEqual(self.chk(d)["status"], "valid_claims")

    def test_confidence_bounds_and_absolute(self):
        for conf, tag in ((1.0, "absolute_certainty"), (1.5, "confidence_bad"),
                          (-0.1, "confidence_bad"), (True, "confidence_bad")):
            d = make([claim(1, confidence=conf)])
            self.assertTrue(any(tag in e for e in self.chk(d)["errors"]), conf)
        r = self.chk(make([claim(1, confidence=0.4)]))
        self.assertEqual(r["status"], "pending")
        self.assertTrue(any("material_low_confidence" in p
                            for p in r["pending"]))

    def test_contradiction_unresolved_pending(self):
        d = make([claim(1), claim(2, contradicts_claim_ids=["claim-1"])])
        r = self.chk(d)
        self.assertEqual(r["status"], "pending")
        self.assertTrue(any("contradiction_unresolved" in p
                            for p in r["pending"]))
        d = make([claim(1), claim(2, contradicts_claim_ids=["claim-1"],
                                 resolution_hash=H("res"))])
        self.assertEqual(self.chk(d)["status"], "valid_claims")

    def test_scope_and_separation(self):
        d = make([claim(1, scope="galaxy")])
        self.assertTrue(any("scope_unknown" in e
                            for e in self.chk(d)["errors"]))
        for scope in ("personal", "company", "listed", "national"):
            self.assertEqual(self.chk(make([claim(1, scope=scope)]))["status"],
                             "valid_claims")
        d = make([claim(1, reviewed_by="junshi-pipeline")])
        self.assertTrue(any("self_reviewed" in e
                            for e in self.chk(d)["errors"]))

    def test_citations_cross_check(self):
        self.assertEqual(self.chk(make(), citations=citations())["status"],
                         "valid_claims")
        d = make([claim(1), claim(2)])  # claim-2 factual 未入引用表
        r = self.chk(d, citations=citations())
        self.assertTrue(any("factual_not_in_citations:claim-2" in p
                            for p in r["pending"]))
        d = make([claim(1, claim_hash=H("drift"))])
        e = self.chk(d, citations=citations())["errors"]
        self.assertTrue(any("cited_claim_hash_drift" in x for x in e))

    def test_declared_counts_and_tamper(self):
        d = make(); d["declared_by_type"] = {"factual": 9}
        d["manifest_hash"] = cl.canon_hash(d, "manifest_hash")
        self.assertIn("declared_by_type_mismatch", self.chk(d)["errors"])
        d = make(); d["claims"][0]["confidence"] = 0.7
        e = self.chk(d)["errors"]
        self.assertIn("root_hash_mismatch", e)
        self.assertIn("manifest_hash_mismatch", e)

    def test_synthetic_price_true_content(self):
        d = make(); d["synthetic"] = True; d["price"] = 1
        d["true_number"] = "1/31"
        d["manifest_hash"] = cl.canon_hash(d, "manifest_hash")
        e = self.chk(d)["errors"]
        self.assertIn("synthetic_not_counted", e)
        self.assertIn("price_not_null", e)
        self.assertIn("true_number_not_0_31", e)
        d = make(); d["claims"][0]["answer_text"] = "x"; fix(d)
        self.assertTrue(any("credential_or_content" in x
                            for x in self.chk(d)["errors"]))

    def test_empty_and_stale_pending(self):
        r = self.chk(make([]))
        self.assertEqual(r["status"], "pending")
        self.assertIn("no_claim_recorded", r["pending"])
        d = make(); d["declared_at"] = "2026-11-01T19:00:00+08:00"
        for c in d["claims"]:
            c["asserted_at"] = "2026-11-01T18:00:00+08:00"
            c["reviewed_at"] = "2026-11-01T18:30:00+08:00"
        d["manifest_hash"] = cl.canon_hash(d, "manifest_hash")
        self.assertIn("stale_claim_manifest", self.chk(d)["pending"])

    def test_root_hash_order_insensitive(self):
        cs = [claim(1), claim(2)]
        self.assertEqual(cl.root_hash(cs), cl.root_hash(cs[::-1]))

if __name__ == "__main__":
    unittest.main()
