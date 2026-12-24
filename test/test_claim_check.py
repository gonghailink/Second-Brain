import hashlib
import unittest

from claim_check import check_claims, register_digest


def h(text):
    return hashlib.sha256(text.encode()).hexdigest()


def make_claim(cid, ctype="factual", **over):
    claim = {
        "claim_id": cid,
        "statement_sha256": h(f"statement-{cid}"),
        "statement_bytes": 180,
        "claim_type": ctype,
        "status": "active",
        "status_reason_code": None,
        "superseded_by": None,
        "scope_kind": "country",
        "scope_ref": "cn",
        "language": "zh-CN",
        "original_language": "en",
        "as_of": "2026-12-24T18:00:00+08:00",
        "valid_until": None,
        "confidence": 0.8,
        "unit": None,
        "denominator": None,
        "baseline_ref": None,
        "comparator_ref": None,
        "mechanism_sha256": None,
    }
    if ctype == "quantitative":
        claim.update(unit="percent", denominator=1000,
                     baseline_ref="baseline-2025")
    elif ctype == "comparative":
        claim.update(baseline_ref="baseline-2025",
                     comparator_ref="peer-group")
    elif ctype == "causal":
        claim.update(mechanism_sha256=h(f"mech-{cid}"))
    elif ctype == "forecast":
        claim.update(valid_until="2027-06-30T00:00:00+08:00",
                     confidence=0.6)
    claim.update(over)
    return claim


def make_register(claims=None, **over):
    if claims is None:
        claims = [
            make_claim("CLAIM-1"),
            make_claim("CLAIM-2", "quantitative"),
            make_claim("CLAIM-3", "forecast"),
        ]
    register = {
        "claim_register_id": "semantic-claim-register-1",
        "item": "semantic_contrast100",
        "authored_by": "liudi-seat",
        "authored_at": "2026-12-24T20:00:00+08:00",
        "verified_by": "sentinel",
        "verified_at": "2026-12-24T20:05:00+08:00",
        "declared_total_claims": len(claims),
        "declared_active_claims": sum(
            1 for c in claims if c.get("status") == "active"),
        "declared_quantitative_claims": sum(
            1 for c in claims
            if c.get("status") == "active"
            and c.get("claim_type") == "quantitative"),
        "price": None,
        "claims": claims,
    }
    register.update(over)
    register["register_hash"] = register_digest(register)
    return register


class ClaimCheckTest(unittest.TestCase):
    def test_valid_register(self):
        r = check_claims(make_register())
        self.assertEqual(r["verdict"], "claims_valid")
        self.assertEqual(r["active_claims"], 3)
        self.assertEqual(r["quantitative_claims"], 1)
        self.assertFalse(r["flips_true_number"])
        self.assertEqual(r["true_number"], "0/68")

    def test_no_claims_honest(self):
        self.assertEqual(check_claims(None)["verdict"],
                         "no_claims")

    def test_synthetic_never_counts(self):
        r = check_claims(make_register(synthetic=True))
        self.assertEqual(r["verdict"], "synthetic_not_counted")

    def test_quantitative_needs_denominator(self):
        claims = [make_claim("CLAIM-1", "quantitative",
                             denominator=None)]
        r = check_claims(make_register(claims))
        self.assertEqual(r["verdict"], "invalid_claims")
        self.assertTrue(any("denominator" in e
                            for e in r["errors"]))

    def test_quantitative_denominator_positive_int(self):
        claims = [make_claim("CLAIM-1", "quantitative",
                             denominator=0)]
        r = check_claims(make_register(claims))
        self.assertEqual(r["verdict"], "invalid_claims")

    def test_factual_smuggled_unit_rejected(self):
        claims = [make_claim("CLAIM-1", unit="percent")]
        r = check_claims(make_register(claims))
        self.assertEqual(r["verdict"], "invalid_claims")
        self.assertTrue(any("smuggled" in e for e in r["errors"]))

    def test_comparative_self_comparison_rejected(self):
        claims = [make_claim("CLAIM-1", "comparative",
                             comparator_ref="baseline-2025")]
        r = check_claims(make_register(claims))
        self.assertEqual(r["verdict"], "invalid_claims")

    def test_causal_needs_mechanism(self):
        claims = [make_claim("CLAIM-1", "causal",
                             mechanism_sha256=None)]
        r = check_claims(make_register(claims))
        self.assertEqual(r["verdict"], "invalid_claims")

    def test_forecast_needs_horizon_and_uncertainty(self):
        claims = [make_claim("CLAIM-1", "forecast",
                             valid_until=None)]
        self.assertEqual(check_claims(make_register(claims))
                         ["verdict"], "invalid_claims")
        claims = [make_claim("CLAIM-1", "forecast",
                             confidence=1)]
        self.assertEqual(check_claims(make_register(claims))
                         ["verdict"], "invalid_claims")

    def test_duplicate_statement_rejected(self):
        claims = [make_claim("CLAIM-1"),
                  make_claim("CLAIM-2",
                             statement_sha256=h("statement-"
                                                "CLAIM-1"))]
        r = check_claims(make_register(claims))
        self.assertEqual(r["verdict"], "invalid_claims")
        self.assertTrue(any("duplicate" in e for e in r["errors"]))

    def test_supersession_chain_ends_live(self):
        claims = [
            make_claim("CLAIM-1", status="superseded",
                       status_reason_code="superseded",
                       superseded_by="CLAIM-2"),
            make_claim("CLAIM-2", status="superseded",
                       status_reason_code="superseded",
                       superseded_by="CLAIM-3"),
            make_claim("CLAIM-3"),
        ]
        r = check_claims(make_register(claims))
        self.assertEqual(r["verdict"], "claims_valid")
        self.assertEqual(r["active_claims"], 1)

    def test_supersession_cycle_rejected(self):
        claims = [
            make_claim("CLAIM-1", status="superseded",
                       status_reason_code="superseded",
                       superseded_by="CLAIM-2"),
            make_claim("CLAIM-2", status="superseded",
                       status_reason_code="superseded",
                       superseded_by="CLAIM-1"),
        ]
        r = check_claims(make_register(claims))
        self.assertEqual(r["verdict"], "invalid_claims")
        self.assertTrue(any("cycle" in e for e in r["errors"]))

    def test_superseded_into_withdrawn_rejected(self):
        claims = [
            make_claim("CLAIM-1", status="superseded",
                       status_reason_code="superseded",
                       superseded_by="CLAIM-2"),
            make_claim("CLAIM-2", status="withdrawn",
                       status_reason_code="refuted"),
        ]
        r = check_claims(make_register(claims))
        self.assertEqual(r["verdict"], "invalid_claims")

    def test_withdrawn_needs_reason(self):
        claims = [make_claim("CLAIM-1", status="withdrawn")]
        r = check_claims(make_register(claims))
        self.assertEqual(r["verdict"], "invalid_claims")

    def test_stale_active_claim_not_asserted(self):
        claims = [make_claim(
            "CLAIM-1",
            valid_until="2026-12-24T19:00:00+08:00")]
        r = check_claims(make_register(claims),
                         as_of="2026-12-24T21:00:00+08:00")
        self.assertEqual(r["verdict"], "claims_stale")
        self.assertEqual(r["stale_claims"], ["CLAIM-1"])

    def test_declared_totals_must_match(self):
        r = check_claims(make_register(declared_active_claims=2))
        self.assertEqual(r["verdict"], "invalid_claims")
        self.assertTrue(any("declared_active" in e
                            for e in r["errors"]))

    def test_author_cannot_self_verify(self):
        r = check_claims(make_register(verified_by="liudi-seat"))
        self.assertEqual(r["verdict"], "invalid_claims")

    def test_statement_text_forbidden(self):
        claims = [make_claim("CLAIM-1",
                             statement_text="verbatim")]
        r = check_claims(make_register(claims))
        self.assertEqual(r["verdict"], "invalid_claims")
        self.assertTrue(any("forbidden" in e
                            for e in r["errors"]))

    def test_cited_cross_check(self):
        reg = make_register()
        r = check_claims(reg, cited_claims=["CLAIM-1",
                                            "CLAIM-2"])
        self.assertEqual(r["verdict"], "invalid_claims")
        self.assertTrue(any("CLAIM-3" in e for e in r["errors"]))
        r = check_claims(reg, cited_claims=["CLAIM-1", "CLAIM-2",
                                            "CLAIM-3"])
        self.assertEqual(r["verdict"], "claims_valid")
        claims = [
            make_claim("CLAIM-1", status="withdrawn",
                       status_reason_code="error"),
            make_claim("CLAIM-2"),
        ]
        r = check_claims(make_register(claims),
                         cited_claims=["CLAIM-1", "CLAIM-2"])
        self.assertEqual(r["verdict"], "invalid_claims")

    def test_register_edit_breaks_hash(self):
        reg = make_register()
        reg["claims"][0]["confidence"] = 0.1
        r = check_claims(reg)
        self.assertEqual(r["verdict"], "invalid_claims")
        self.assertTrue(any("register_hash" in e
                            for e in r["errors"]))

    def test_price_must_be_null(self):
        r = check_claims(make_register(price=10))
        self.assertEqual(r["verdict"], "invalid_claims")


if __name__ == "__main__":
    unittest.main()
