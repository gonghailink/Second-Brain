import hashlib, unittest
from junshi_dependencies_check import check_registry, registry_digest, main

H = lambda s: hashlib.sha256(s.encode()).hexdigest()
DECLARED = "2026-12-24T21:00:00+08:00"
CHAIN = [("seal", "roles"), ("questions", "seal"), ("rubric", "questions"),
         ("scoring", "rubric"), ("judgement", "scoring"),
         ("light", "judgement"), ("registry", "light")]


def dep(n, gate, on, **kw):
    d = {"dependency_id": f"junshi-dependency-{n}", "gate": gate,
         "depends_on_gate": on, "title": f"闸门依赖第{n}件",
         "owner_seat": "liudi-seat", "status": "satisfied",
         "evidence_hash": H(f"ev{n}"), "waiver_by": None,
         "rationale": "前置闸证据齐备已满足",
         "contains_answer_key": False, "contains_sealed_content": False}
    d.update(kw)
    return d


def chain(**overrides):
    out = []
    for i, (g, on) in enumerate(CHAIN, 1):
        out.append(dep(i, g, on, **overrides.get(g, {})))
    return out


def fix(r):
    counts = {"total": len(r["dependencies"]), "satisfied": 0,
              "blocked": 0, "waived": 0, "uncovered": 0}
    covered = set()
    for d in r["dependencies"]:
        if d.get("status") in counts:
            counts[d["status"]] += 1
        covered.add(d.get("gate"))
    counts["uncovered"] = len({"seal", "questions", "rubric", "scoring",
                                "judgement", "light", "registry"} - covered)
    r["declared_counts"] = counts
    r["registry_hash"] = registry_digest(r)
    return r


def reg(deps, **kw):
    r = {"set_id": "junshi-blind-v2",
         "registry_id": "junshi-blind-v2-dependencies-1",
         "declared_at": DECLARED, "declared_by": "deeprhys-chair",
         "dependencies": deps, "declared_counts": {}, "registry_hash": "",
         "true_number": "0/31", "price": None, "synthetic": False,
         "flips_true_number": False, "lights_lit": 0}
    r.update(kw)
    return fix(r)


class T(unittest.TestCase):
    def test_ok_chain(self):
        r = check_registry(reg(chain()))
        self.assertEqual(r["status"], "ok")
        self.assertEqual(r["true_number"], "0/31")
        self.assertIsNone(r["price"])
        self.assertFalse(r["flips_true_number"])
        self.assertEqual(r["lights_lit"], 0)
        self.assertEqual(r["uncovered_gates"], [])

    def test_blocked_pending(self):
        deps = chain(scoring=dict(status="blocked", evidence_hash=None,
                                  rationale="评分闸等量规先定版"))
        # judgement 依赖 scoring, scoring 被堵时 judgement 不许 satisfied
        deps[4] = dep(5, "judgement", "scoring", status="blocked",
                      evidence_hash=None, rationale="等评分闸先解除阻塞")
        deps[5] = dep(6, "light", "judgement", status="blocked",
                      evidence_hash=None, rationale="等裁定闸先解除阻塞")
        deps[6] = dep(7, "registry", "light", status="blocked",
                      evidence_hash=None, rationale="等点灯闸先解除阻塞")
        r = check_registry(reg(deps))
        self.assertEqual(r["status"], "pending")
        self.assertEqual(r["counts"]["blocked"], 4)

    def test_transitive_blocked_satisfied_rejected(self):
        deps = chain(scoring=dict(status="blocked", evidence_hash=None,
                                  rationale="评分闸等量规先定版"))
        r = check_registry(reg(deps))
        self.assertEqual(r["status"], "invalid")
        self.assertTrue(any("prerequisite scoring is blocked" in e
                            for e in r["errors"]))

    def test_uncovered_named_pending(self):
        r = check_registry(reg(chain()[:3]))
        self.assertEqual(r["status"], "pending")
        self.assertEqual(r["uncovered_gates"],
                         ["judgement", "light", "registry", "scoring"])

    def test_self_dependency_rejected(self):
        deps = chain()
        deps[0] = dep(1, "seal", "seal")
        self.assertEqual(check_registry(reg(deps))["status"], "invalid")

    def test_cycle_rejected(self):
        deps = chain()
        deps.append(dep(8, "roles", "registry"))
        r = check_registry(reg(deps))
        self.assertEqual(r["status"], "invalid")
        self.assertTrue(any("cycle" in e for e in r["errors"]))

    def test_duplicate_edge_rejected(self):
        deps = chain()
        deps.append(dep(8, "seal", "roles"))
        self.assertEqual(check_registry(reg(deps))["status"], "invalid")

    def test_pipeline_owner_rejected(self):
        deps = chain(seal=dict(owner_seat="junshi-pipeline"))
        self.assertEqual(check_registry(reg(deps))["status"], "invalid")

    def test_satisfied_needs_evidence(self):
        deps = chain(seal=dict(evidence_hash=None))
        self.assertEqual(check_registry(reg(deps))["status"], "invalid")

    def test_duplicate_evidence_rejected(self):
        deps = chain(questions=dict(evidence_hash=H("ev1")))
        self.assertEqual(check_registry(reg(deps))["status"], "invalid")

    def test_blocked_must_not_carry_evidence(self):
        deps = chain()
        deps[6] = dep(7, "registry", "light", status="blocked",
                      rationale="登记册等点灯闸先完成")
        self.assertEqual(check_registry(reg(deps))["status"], "invalid")

    def test_waived_only_chair_helmsman(self):
        deps = chain()
        deps[6] = dep(7, "registry", "light", status="waived",
                      evidence_hash=None, waiver_by="liudi-seat",
                      rationale="主席裁定此依赖可豁免")
        self.assertEqual(check_registry(reg(deps))["status"], "invalid")
        deps[6] = dep(7, "registry", "light", status="waived",
                      evidence_hash=None, waiver_by="deeprhys-chair",
                      rationale="主席裁定此依赖可豁免")
        self.assertEqual(check_registry(reg(deps))["status"], "ok")

    def test_sealed_content_rejected(self):
        deps = chain(seal=dict(contains_sealed_content=True))
        self.assertEqual(check_registry(reg(deps))["status"], "invalid")

    def test_credential_field_rejected_no_echo(self):
        deps = chain()
        deps[0] = dict(deps[0], api_token="should-not-echo")
        r = check_registry(reg(deps))
        self.assertEqual(r["status"], "invalid")
        self.assertNotIn("should-not-echo", str(r))

    def test_counts_mismatch_rejected(self):
        r0 = reg(chain())
        r0["declared_counts"]["satisfied"] = True
        r0["registry_hash"] = registry_digest(r0)
        self.assertEqual(check_registry(r0)["status"], "invalid")

    def test_synthetic_and_price_rejected(self):
        self.assertEqual(check_registry(reg(chain(), synthetic=True))["status"],
                         "invalid")
        self.assertEqual(check_registry(reg(chain(), price=10))["status"],
                         "invalid")
        self.assertEqual(check_registry(reg(chain(), lights_lit=1))["status"],
                         "invalid")

    def test_empty_invalid(self):
        r = check_registry(reg([]))
        self.assertEqual(r["status"], "invalid")
        self.assertTrue(any("no_dependencies_record" in e for e in r["errors"]))

    def test_main_no_arg_hold(self):
        self.assertEqual(main([]), 1)


if __name__ == "__main__":
    unittest.main()
