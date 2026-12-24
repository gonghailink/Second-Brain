import copy, hashlib, unittest
import junshi_glossary_check as g

GATES = ["roles", "seal", "questions", "rubric", "scoring", "judgement", "light", "registry"]
TERMS = ["角色席位", "密封封存", "盲测题组", "评分量规", "打分汇总", "判定结论", "点灯状态", "登记册本"]


def term(i, gate=None, **kw):
    e = {"term_id": f"junshi-term-{i}", "gate": gate or GATES[(i - 1) % 8],
         "term": TERMS[(i - 1) % 8] + (str(i) if i > 8 else ""),
         "language": "zh-CN", "definition_ref": f"glossary definition {i}",
         "definition_hash": hashlib.sha256(f"def{i}".encode()).hexdigest(),
         "aliases": [], "expanded_form": None, "status": "active",
         "recorded_by": "liudi-seat", "verified_by": "sentinel",
         "recorded_at": f"2026-12-24T0{i % 10}:00:00+08:00",
         "retired_reason": None, "replacement_term_id": None,
         "contains_answer_key": False, "contains_sealed_content": False}
    e.update(kw)
    return e


def registry(terms, counts=None, **kw):
    if counts is None:
        covered = {e["gate"] for e in terms if e["status"] == "active"}
        counts = {"total": len(terms),
                  "active": sum(e["status"] == "active" for e in terms),
                  "retired": sum(e["status"] == "retired" for e in terms),
                  "proposed": sum(e["status"] == "proposed" for e in terms),
                  "uncovered": 8 - len(covered), "incomplete": 0}
    reg = {"set_id": "junshi-blind-v2",
           "registry_id": "junshi-blind-v2-glossary-1",
           "declared_at": "2026-12-24T12:00:00+08:00",
           "declared_by": "deeprhys-chair", "terms": terms,
           "declared_counts": counts, "registry_hash": "",
           "true_number": "0/31", "price": None, "synthetic": False,
           "flips_true_number": False, "lights_lit": 0}
    reg.update(kw)
    reg["registry_hash"] = g.registry_digest(reg)
    return reg


def full():
    return [term(i + 1) for i in range(8)]


class GlossaryTest(unittest.TestCase):
    def test_valid_full_coverage(self):
        r = g.check_registry(registry(full()))
        self.assertEqual(r["status"], "valid", r["errors"])
        self.assertFalse(r["flips_true_number"])
        self.assertEqual(r["true_number"], "0/31")
        self.assertIsNone(r["price"])

    def test_empty_pending(self):
        r = g.check_registry(registry([]))
        self.assertEqual(r["status"], "pending")
        self.assertIn("no_glossary_record", r["errors"])
        self.assertEqual(len(r["uncovered_gates"]), 8)

    def test_missing_gate_pending(self):
        r = g.check_registry(registry(full()[:7]))
        self.assertEqual(r["status"], "pending")
        self.assertEqual(r["uncovered_gates"], ["registry"])

    def test_proposed_pending(self):
        terms = full() + [term(9, status="proposed", verified_by=None)]
        r = g.check_registry(registry(terms))
        self.assertEqual(r["status"], "pending", r["errors"])

    def test_duplicate_active_term_invalid(self):
        terms = full()
        terms[1] = term(2, term=terms[0]["term"])
        r = g.check_registry(registry(terms))
        self.assertEqual(r["status"], "invalid")
        self.assertTrue(any("collides" in e for e in r["errors"]))

    def test_alias_collides_with_term_invalid(self):
        terms = full()
        terms[1] = term(2, aliases=[terms[0]["term"]])
        r = g.check_registry(registry(terms))
        self.assertEqual(r["status"], "invalid")

    def test_alias_duplicate_own_term_invalid(self):
        terms = full()
        terms[0] = term(1, aliases=[terms[0]["term"]])
        self.assertEqual(g.check_registry(registry(terms))["status"], "invalid")

    def test_acronym_needs_expansion(self):
        terms = full()
        terms[0] = term(1, term="MCP", language="en")
        counts = {"total": 8, "active": 8, "retired": 0, "proposed": 0,
                  "uncovered": 1, "incomplete": 1}
        r = g.check_registry(registry(terms, counts))
        self.assertEqual(r["status"], "invalid")
        self.assertEqual(r["incomplete_ids"], ["junshi-term-1"])

    def test_acronym_with_expansion_valid(self):
        terms = full()
        terms[0] = term(1, term="MCP", language="en",
                        expanded_form="Model Context Protocol")
        self.assertEqual(g.check_registry(registry(terms))["status"], "valid")

    def test_non_acronym_expansion_invalid(self):
        terms = full()
        terms[0] = term(1, expanded_form="some expansion text")
        self.assertEqual(g.check_registry(registry(terms))["status"], "invalid")

    def test_self_verified_invalid(self):
        terms = full()
        terms[0] = term(1, verified_by="liudi-seat")
        self.assertEqual(g.check_registry(registry(terms))["status"], "invalid")

    def test_pipeline_recorder_invalid(self):
        terms = full()
        terms[0] = term(1, recorded_by="junshi-pipeline")
        self.assertEqual(g.check_registry(registry(terms))["status"], "invalid")

    def test_bad_definition_hash_invalid(self):
        terms = full()
        terms[0] = term(1, definition_hash="xyz")
        self.assertEqual(g.check_registry(registry(terms))["status"], "invalid")

    def test_unknown_language_invalid(self):
        terms = full()
        terms[0] = term(1, language="fr")
        self.assertEqual(g.check_registry(registry(terms))["status"], "invalid")

    def test_retired_needs_reason(self):
        terms = full() + [term(9, status="retired", verified_by=None)]
        self.assertEqual(g.check_registry(registry(terms))["status"], "invalid")

    def test_retired_with_replacement_valid(self):
        terms = full() + [term(9, status="retired", verified_by=None,
                               retired_reason="replaced by newer wording",
                               replacement_term_id="junshi-term-1")]
        r = g.check_registry(registry(terms))
        self.assertEqual(r["status"], "valid", r["errors"])

    def test_retired_bad_replacement_invalid(self):
        terms = full() + [term(9, status="retired", verified_by=None,
                               retired_reason="replaced by newer wording",
                               replacement_term_id="junshi-term-99")]
        self.assertEqual(g.check_registry(registry(terms))["status"], "invalid")

    def test_proposed_with_verifier_invalid(self):
        terms = full() + [term(9, status="proposed")]
        self.assertEqual(g.check_registry(registry(terms))["status"], "invalid")

    def test_counts_mismatch_invalid(self):
        reg = registry(full())
        reg["declared_counts"]["active"] = 7
        reg["registry_hash"] = g.registry_digest(reg)
        self.assertEqual(g.check_registry(reg)["status"], "invalid")

    def test_bool_count_invalid(self):
        reg = registry(full())
        reg["declared_counts"]["retired"] = False
        reg["registry_hash"] = g.registry_digest(reg)
        self.assertEqual(g.check_registry(reg)["status"], "invalid")

    def test_hash_tamper_invalid(self):
        reg = registry(full())
        reg["terms"][0]["term"] = "篡改词条"
        self.assertEqual(g.check_registry(reg)["status"], "invalid")

    def test_synthetic_and_flips_invalid(self):
        self.assertEqual(g.check_registry(registry(full(), synthetic=True))["status"], "invalid")
        self.assertEqual(g.check_registry(registry(full(), flips_true_number=True))["status"], "invalid")
        self.assertEqual(g.check_registry(registry(full(), lights_lit=1))["status"], "invalid")
        self.assertEqual(g.check_registry(registry(full(), price=15))["status"], "invalid")
        self.assertEqual(g.check_registry(registry(full(), true_number="1/31"))["status"], "invalid")

    def test_credential_field_rejected_not_echoed(self):
        reg = registry(full())
        reg["terms"][0]["api_key"] = "should-not-echo"
        reg["registry_hash"] = g.registry_digest(reg)
        r = g.check_registry(reg)
        self.assertEqual(r["status"], "invalid")
        self.assertNotIn("should-not-echo", " ".join(r["errors"]))

    def test_sealed_flags_must_be_false(self):
        terms = full()
        terms[0] = term(1, contains_sealed_content=True)
        self.assertEqual(g.check_registry(registry(terms))["status"], "invalid")

    def test_recorded_backwards_invalid(self):
        terms = full()
        terms[1] = term(2, recorded_at="2026-12-24T00:00:00+08:00")
        self.assertEqual(g.check_registry(registry(terms))["status"], "invalid")

    def test_main_no_arg_hold(self):
        self.assertEqual(g.main([]), 1)


if __name__ == "__main__":
    unittest.main()
