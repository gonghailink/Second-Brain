import copy
import unittest

from versions_check import REQUIRED, check_versions, versions_hash

AS_OF = "2026-12-24T22:00:00+08:00"
VERSIONS = {"corpus": "1.2.0", "embedding_model": "3.5.0",
            "rerank_model": "3.5.1", "prompt_template": "0.9.0",
            "schema": "1.0.0", "engine_code": "1.4.2"}


def pins(**overrides):
    out = []
    for i, comp in enumerate(REQUIRED):
        pin = {"component": comp,
               "version": overrides.get(comp, VERSIONS[comp]),
               "status": "active",
               "artifact_hash": chr(ord("a") + i) * 64,
               "pinned_at": "2026-12-20T10:00:00+08:00",
               "pinned_by": "liudi-seat",
               "verified_by": "sentinel"}
        if comp == "corpus":
            pin["schema_major"] = 1
        out.append(pin)
    return out


def record(pin_list=None, **kw):
    rec = {"item": "semantic_contrast100", "price": None,
           "pins": pins() if pin_list is None else pin_list}
    rec.update(kw)
    return rec


class VersionsCheckTest(unittest.TestCase):
    def test_valid_manifest(self):
        rec = record(declared_total=6)
        rec["versions_hash"] = versions_hash(rec["pins"])
        out = check_versions(rec, as_of=AS_OF)
        self.assertEqual(out["verdict"], "versions_valid")
        self.assertEqual(out["pins"], 6)
        self.assertFalse(out["flips_true_number"])

    def test_empty_and_none_honest(self):
        for rec in (None, record([]), {"pins": []}):
            out = check_versions(rec)
            self.assertEqual(out["verdict"],
                             "no_versions_record")

    def test_synthetic_not_counted(self):
        out = check_versions({"synthetic": True, "pins": pins()})
        self.assertEqual(out["verdict"], "synthetic_not_counted")

    def test_missing_required_floats(self):
        out = check_versions(record(pins()[:-1]))
        self.assertEqual(out["verdict"], "invalid")
        self.assertTrue(any("engine_code" in e
                            for e in out["errors"]))

    def test_floating_and_range_rejected(self):
        for bad in ("latest", "main", "^1.2.0", ">=1.0.0",
                    "1.x", "*", "v1.2.0", "1.2"):
            out = check_versions(record(pins(corpus=bad)))
            self.assertEqual(out["verdict"], "invalid", bad)

    def test_duplicate_component_and_unknown(self):
        dup = pins() + [dict(pins()[0],
                             artifact_hash="f" * 64)]
        self.assertEqual(check_versions(record(dup))["verdict"],
                         "invalid")
        unknown = pins()
        unknown[0] = dict(unknown[0], component="mystery")
        self.assertEqual(
            check_versions(record(unknown))["verdict"],
            "invalid")

    def test_duplicate_hash_and_deprecated(self):
        bad = pins()
        bad[1]["artifact_hash"] = bad[0]["artifact_hash"]
        self.assertEqual(check_versions(record(bad))["verdict"],
                         "invalid")
        dep = pins()
        dep[0]["status"] = "deprecated"
        self.assertEqual(check_versions(record(dep))["verdict"],
                         "invalid")

    def test_schema_engine_major_mismatch(self):
        out = check_versions(record(pins(schema="2.0.0")))
        self.assertEqual(out["verdict"], "invalid")

    def test_corpus_schema_major_mismatch(self):
        bad = pins()
        bad[0]["schema_major"] = 9
        self.assertEqual(check_versions(record(bad))["verdict"],
                         "invalid")

    def test_self_verify_and_future_pin(self):
        bad = pins()
        bad[0]["verified_by"] = bad[0]["pinned_by"]
        self.assertEqual(check_versions(record(bad))["verdict"],
                         "invalid")
        future = pins()
        future[0]["pinned_at"] = "2026-12-25T10:00:00+08:00"
        self.assertEqual(
            check_versions(record(future),
                           as_of=AS_OF)["verdict"], "invalid")

    def test_silent_downgrade_rejected_rollback_ok(self):
        prev = record()
        down = record(pins(engine_code="1.4.1"))
        self.assertEqual(
            check_versions(down, previous=prev)["verdict"],
            "invalid")
        ok_pins = pins(engine_code="1.4.1")
        ok_pins[-1]["rollback_reason"] = "1.4.2 broke rerank"
        self.assertEqual(
            check_versions(record(ok_pins),
                           previous=prev)["verdict"],
            "versions_valid")
        up = record(pins(engine_code="1.5.0"))
        self.assertEqual(
            check_versions(up, previous=prev)["verdict"],
            "versions_valid")

    def test_declared_count_and_hash(self):
        self.assertEqual(
            check_versions(record(declared_total=5))["verdict"],
            "invalid")
        rec = record(versions_hash="0" * 64)
        self.assertEqual(check_versions(rec)["verdict"],
                         "invalid")

    def test_price_flips_and_credentials(self):
        self.assertEqual(
            check_versions(record(price=1))["verdict"],
            "invalid")
        self.assertEqual(
            check_versions(
                record(flips_true_number=True))["verdict"],
            "invalid")
        bad = pins()
        bad[0]["api_key"] = "should-not-be-here"
        out = check_versions(record(bad))
        self.assertEqual(out["verdict"], "invalid")
        self.assertNotIn("should-not-be-here",
                         " ".join(out["errors"]))

    def test_optional_component_allowed_once(self):
        extra = pins() + [{
            "component": "tokenizer", "version": "2.0.0",
            "status": "active", "artifact_hash": "9" * 64,
            "pinned_at": "2026-12-20T10:00:00+08:00",
            "pinned_by": "liudi-seat",
            "verified_by": "sentinel"}]
        self.assertEqual(
            check_versions(record(extra))["verdict"],
            "versions_valid")


if __name__ == "__main__":
    unittest.main()
