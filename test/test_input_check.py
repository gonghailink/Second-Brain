#!/usr/bin/env python3
import copy
import hashlib
import unittest

from input_check import check_inputs, register_digest, main


def h(text):
    return hashlib.sha256(text.encode()).hexdigest()


def inp(iid, kind, channel, **over):
    s = {
        "input_id": iid, "case_ref": "case-001", "kind": kind,
        "channel": channel, "content_sha256": h("in-" + iid),
        "content_bytes": 128, "original_language": "en",
        "user_language": "zh", "country": "US",
        "privacy_class": "public",
        "consent_basis": "not_required",
        "received_at": "2026-12-20T00:00:00+08:00",
        "retention_until": None, "status": "active",
        "withdraw_reason": None,
    }
    s.update(over)
    return s


def record(inputs=None, **over):
    if inputs is None:
        inputs = [
            inp("a-question", "question", "chat"),
            inp("b-document", "document", "upload"),
            inp("c-dataset", "dataset", "scheduled_feed"),
        ]
    r = {
        "input_register_id": "semantic-input-register-1",
        "item": "semantic_contrast100",
        "compiled_by": "liudi-seat",
        "compiled_at": "2026-12-24T12:00:00+08:00",
        "verified_by": "sentinel",
        "verified_at": "2026-12-24T13:00:00+08:00",
        "declared_total_inputs": len(inputs),
        "declared_active_inputs": sum(
            1 for s in inputs if s["status"] == "active"),
        "declared_kinds": len(
            {s["kind"] for s in inputs
             if s["status"] == "active"}),
        "declared_channels": len(
            {s["channel"] for s in inputs
             if s["status"] == "active"}),
        "expected_input_kinds": ["question", "document",
                                 "dataset"],
        "price": None, "inputs": inputs,
    }
    r.update(over)
    r["register_hash"] = register_digest(r)
    return r


class InputCheckTest(unittest.TestCase):
    def test_valid(self):
        out = check_inputs(record())
        self.assertEqual(out["verdict"], "inputs_valid")
        self.assertFalse(out["flips_true_number"])
        self.assertEqual(out["true_number"], "0/68")

    def test_no_inputs_and_synthetic(self):
        self.assertEqual(check_inputs(None)["verdict"],
                         "no_inputs")
        r = record()
        r["synthetic"] = True
        self.assertEqual(check_inputs(r)["verdict"],
                         "synthetic_not_counted")

    def test_kind_channel_pairing(self):
        r = record([inp("a-voice", "voice_note", "api")],
                   expected_input_kinds=["voice_note"])
        out = check_inputs(r)
        self.assertEqual(out["verdict"], "invalid_inputs")
        self.assertTrue(any("channel" in e
                            for e in out["errors"]))

    def test_duplicate_hash_rejected(self):
        a = inp("a-question", "question", "chat")
        b = inp("b-question", "question", "api",
                content_sha256=a["content_sha256"])
        out = check_inputs(record([a, b],
                           expected_input_kinds=["question"]))
        self.assertEqual(out["verdict"], "invalid_inputs")

    def test_plaintext_forbidden(self):
        r = record()
        r["inputs"][0]["raw_text"] = "secret question"
        r["register_hash"] = register_digest(r)
        out = check_inputs(r)
        self.assertEqual(out["verdict"], "invalid_inputs")
        self.assertNotIn("secret question", str(out))

    def test_personal_needs_consent_and_retention(self):
        r = record([inp("a-question", "question", "chat",
                        privacy_class="personal")],
                   expected_input_kinds=["question"])
        out = check_inputs(r)
        self.assertEqual(out["verdict"], "invalid_inputs")
        self.assertTrue(any("consent" in e
                            for e in out["errors"]))
        self.assertTrue(any("retention" in e
                            for e in out["errors"]))

    def test_sensitive_needs_explicit(self):
        r = record([inp("a-question", "question", "chat",
                        privacy_class="sensitive",
                        consent_basis="contract",
                        retention_until="2027-01-01T00:00:00+08:00")],
                   expected_input_kinds=["question"])
        self.assertEqual(check_inputs(r)["verdict"],
                         "invalid_inputs")

    def test_missing_kind_is_gaps(self):
        r = record(expected_input_kinds=["question", "image"])
        out = check_inputs(r)
        self.assertEqual(out["verdict"], "input_gaps")
        self.assertEqual(out["missing_expected_kinds"], ["image"])

    def test_overdue_retention_is_gaps(self):
        r = record([inp("a-question", "question", "chat",
                        privacy_class="personal",
                        consent_basis="explicit",
                        retention_until="2026-12-23T00:00:00+08:00")],
                   expected_input_kinds=["question"])
        out = check_inputs(r)
        self.assertEqual(out["verdict"], "input_gaps")
        self.assertEqual(out["overdue_active_inputs"],
                         ["a-question"])

    def test_withdrawn_needs_reason(self):
        r = record([inp("a-question", "question", "chat",
                        status="withdrawn")],
                   expected_input_kinds=["question"])
        self.assertEqual(check_inputs(r)["verdict"],
                         "invalid_inputs")

    def test_declared_drift_and_hash(self):
        r = record()
        r["declared_total_inputs"] = 99
        r["register_hash"] = register_digest(r)
        self.assertEqual(check_inputs(r)["verdict"],
                         "invalid_inputs")
        r2 = record()
        r2["inputs"][0]["content_bytes"] = 999
        self.assertEqual(check_inputs(r2)["verdict"],
                         "invalid_inputs")

    def test_self_verify_and_price(self):
        self.assertEqual(
            check_inputs(record(verified_by="liudi-seat"))
            ["verdict"], "invalid_inputs")
        self.assertEqual(
            check_inputs(record(price=10))["verdict"],
            "invalid_inputs")

    def test_used_cross_check(self):
        r = record()
        self.assertEqual(
            check_inputs(r, used_input_ids=["a-question"])
            ["verdict"], "inputs_valid")
        self.assertEqual(
            check_inputs(r, used_input_ids=["ghost"])
            ["verdict"], "invalid_inputs")
        w = record([inp("a-question", "question", "chat",
                        status="withdrawn",
                        withdraw_reason="user_request")],
                   expected_input_kinds=["question"])
        # withdrawn only input: gaps or invalid via used check
        out = check_inputs(w, used_input_ids=["a-question"])
        self.assertEqual(out["verdict"], "invalid_inputs")

    def test_language_country_explicit(self):
        r = record([inp("a-question", "question", "chat",
                        original_language="English",
                        country="USA")],
                   expected_input_kinds=["question"])
        self.assertEqual(check_inputs(r)["verdict"],
                         "invalid_inputs")

    def test_unsorted_and_bytes(self):
        inputs = [inp("b-question", "question", "chat"),
                  inp("a-question", "question", "api",
                      content_bytes=0)]
        out = check_inputs(record(
            inputs, expected_input_kinds=["question"]))
        self.assertEqual(out["verdict"], "invalid_inputs")

    def test_main_no_file(self):
        self.assertEqual(main([]), 1)


if __name__ == "__main__":
    unittest.main()
