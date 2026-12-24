import hashlib
import unittest

from evidence_check import check_evidence, register_digest


def h(text):
    return hashlib.sha256(text.encode()).hexdigest()


def make_piece(eid, case, source, group, kind="api_response",
               method="official_api", **over):
    piece = {
        "evidence_id": eid,
        "case_id": case,
        "source_id": source,
        "kind": kind,
        "independence_group": group,
        "capture_method": method,
        "locator": f"https://example.org/{source}/item",
        "captured_at": "2026-12-24T19:00:00+08:00",
        "source_published_at": "2026-12-20T09:00:00+08:00",
        "expires_at": None,
        "content_sha256": h(f"content-{eid}"),
        "content_bytes": 4096,
        "language": "zh-CN",
        "original_language": "en",
    }
    piece.update(over)
    return piece


def make_register(evidence=None, **over):
    if evidence is None:
        evidence = [
            make_piece("E001", "CASE-1", "src-alpha", "grp-a"),
            make_piece("E002", "CASE-1", "src-beta", "grp-b",
                       kind="official_record", method="open_data"),
            make_piece("E003", "CASE-1", "src-gamma", "grp-c",
                       kind="archive_capture", method="archive"),
        ]
    register = {
        "evidence_register_id": "semantic-evidence-register-1",
        "item": "semantic_contrast100",
        "compiled_by": "liudi-seat",
        "compiled_at": "2026-12-24T20:00:00+08:00",
        "verified_by": "sentinel",
        "verified_at": "2026-12-24T20:05:00+08:00",
        "declared_total_evidence": len(evidence),
        "declared_independence_groups": len(
            {e["independence_group"] for e in evidence}),
        "declared_cases_covered": len(
            {e["case_id"] for e in evidence}),
        "expected_kinds": sorted({e["kind"] for e in evidence}),
        "price": None,
        "evidence": evidence,
    }
    register.update(over)
    register["register_hash"] = register_digest(register)
    return register


class EvidenceCheckTest(unittest.TestCase):
    def test_valid_register_triangulated(self):
        r = check_evidence(make_register(), cases=["CASE-1"])
        self.assertEqual(r["verdict"], "evidence_valid")
        self.assertEqual(r["independence_groups"], 3)
        self.assertFalse(r["flips_true_number"])
        self.assertEqual(r["true_number"], "0/68")
        self.assertEqual(r["contrast"], "0/100")

    def test_no_evidence_honest(self):
        self.assertEqual(check_evidence(None)["verdict"],
                         "no_evidence")

    def test_synthetic_never_counts(self):
        r = check_evidence(make_register(synthetic=True))
        self.assertEqual(r["verdict"], "synthetic_not_counted")

    def test_missing_expected_kind_is_gap(self):
        reg = make_register(expected_kinds=[
            "api_response", "measurement"])
        r = check_evidence(reg)
        self.assertEqual(r["verdict"], "evidence_gaps")
        self.assertEqual(r["missing_expected_kinds"],
                         ["measurement"])

    def test_expired_piece_is_gap(self):
        evidence = [make_piece(
            "E001", "CASE-1", "src-alpha", "grp-a",
            expires_at="2026-12-24T19:30:00+08:00")]
        r = check_evidence(make_register(evidence),
                           as_of="2026-12-24T21:00:00+08:00")
        self.assertEqual(r["verdict"], "evidence_gaps")
        self.assertEqual(r["expired_evidence"], ["E001"])

    def test_thin_triangulation_not_rounded_up(self):
        evidence = [
            make_piece("E001", "CASE-1", "src-alpha", "grp-a"),
            make_piece("E002", "CASE-1", "src-beta", "grp-b"),
        ]
        r = check_evidence(make_register(evidence),
                           cases=["CASE-1"])
        self.assertEqual(r["verdict"],
                         "evidence_insufficient_triangulation")
        self.assertEqual(r["thin_cases"][0]["independence_groups"], 2)

    def test_same_source_two_groups_fakes_independence(self):
        evidence = [
            make_piece("E001", "CASE-1", "src-alpha", "grp-a"),
            make_piece("E002", "CASE-1", "src-alpha", "grp-b"),
        ]
        r = check_evidence(make_register(evidence))
        self.assertEqual(r["verdict"], "invalid_evidence")
        self.assertTrue(any("fake independence" in e
                            for e in r["errors"]))

    def test_kind_method_mismatch_rejected(self):
        evidence = [make_piece("E001", "CASE-1", "src-alpha",
                               "grp-a", kind="archive_capture",
                               method="rss")]
        r = check_evidence(make_register(evidence))
        self.assertEqual(r["verdict"], "invalid_evidence")

    def test_illegitimate_door_rejected(self):
        evidence = [make_piece("E001", "CASE-1", "src-alpha",
                               "grp-a",
                               capture_method="wall_bypass")]
        r = check_evidence(make_register(evidence))
        self.assertEqual(r["verdict"], "invalid_evidence")

    def test_declared_totals_must_match(self):
        r = check_evidence(make_register(
            declared_independence_groups=9))
        self.assertEqual(r["verdict"], "invalid_evidence")
        self.assertTrue(any("declared_independence" in e
                            for e in r["errors"]))

    def test_duplicate_piece_rejected(self):
        piece = make_piece("E001", "CASE-1", "src-alpha", "grp-a")
        dup = dict(piece, evidence_id="E002")
        r = check_evidence(make_register([piece, dup]))
        self.assertEqual(r["verdict"], "invalid_evidence")

    def test_same_artifact_two_sources_rejected(self):
        evidence = [
            make_piece("E001", "CASE-1", "src-alpha", "grp-a"),
            make_piece("E002", "CASE-1", "src-beta", "grp-b",
                       content_sha256=h("content-E001")),
        ]
        r = check_evidence(make_register(evidence))
        self.assertEqual(r["verdict"], "invalid_evidence")
        self.assertTrue(any("two sources" in e for e in r["errors"]))

    def test_tracking_and_http_locator_rejected(self):
        for locator in ("https://example.org/p?utm_source=x",
                        "http://example.org/p",
                        "https://user:pw@example.org/p"):
            evidence = [make_piece("E001", "CASE-1", "src-alpha",
                                   "grp-a", locator=locator)]
            r = check_evidence(make_register(evidence))
            self.assertEqual(r["verdict"], "invalid_evidence",
                             locator)

    def test_capture_time_order_rejected(self):
        for over in (
                {"captured_at": "2026-12-24T21:00:00+08:00"},
                {"source_published_at":
                 "2026-12-25T09:00:00+08:00"},
                {"expires_at": "2026-12-24T18:00:00+08:00"}):
            evidence = [make_piece("E001", "CASE-1", "src-alpha",
                                   "grp-a", **over)]
            r = check_evidence(make_register(evidence))
            self.assertEqual(r["verdict"], "invalid_evidence",
                             str(over))

    def test_compiler_cannot_self_verify(self):
        r = check_evidence(make_register(verified_by="liudi-seat"))
        self.assertEqual(r["verdict"], "invalid_evidence")

    def test_unsorted_evidence_rejected(self):
        reg = make_register()
        reg["evidence"] = list(reversed(reg["evidence"]))
        reg["register_hash"] = register_digest(reg)
        r = check_evidence(reg)
        self.assertEqual(r["verdict"], "invalid_evidence")
        self.assertTrue(any("sorted" in e for e in r["errors"]))

    def test_content_and_credentials_forbidden(self):
        for field in ("content", "api_key", "cookie"):
            evidence = [make_piece("E001", "CASE-1", "src-alpha",
                                   "grp-a", **{field: "x"})]
            r = check_evidence(make_register(evidence))
            self.assertEqual(r["verdict"], "invalid_evidence",
                             field)
            self.assertTrue(any("forbidden" in e
                                for e in r["errors"]))

    def test_oversize_and_bad_language_rejected(self):
        for over in ({"content_bytes": 999999999},
                     {"content_bytes": 0},
                     {"original_language": "English"}):
            evidence = [make_piece("E001", "CASE-1", "src-alpha",
                                   "grp-a", **over)]
            r = check_evidence(make_register(evidence))
            self.assertEqual(r["verdict"], "invalid_evidence",
                             str(over))

    def test_unlisted_case_rejected(self):
        r = check_evidence(make_register(), cases=["CASE-9"])
        self.assertEqual(r["verdict"], "invalid_evidence")
        self.assertTrue(any("unlisted case" in e
                            for e in r["errors"]))

    def test_register_edit_breaks_hash_and_price_null(self):
        reg = make_register()
        reg["evidence"][0]["kind"] = "measurement"
        r = check_evidence(reg)
        self.assertEqual(r["verdict"], "invalid_evidence")
        self.assertTrue(any("register_hash" in e
                            for e in r["errors"]))
        r = check_evidence(make_register(price=10))
        self.assertEqual(r["verdict"], "invalid_evidence")


if __name__ == "__main__":
    unittest.main()
