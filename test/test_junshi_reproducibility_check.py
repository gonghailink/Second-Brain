import copy, hashlib, unittest
import junshi_reproducibility_check as m

GATES = ["roles", "seal", "questions", "rubric", "scoring",
         "judgement", "light", "registry"]


def h(s):
    return hashlib.sha256(s.encode()).hexdigest()


def entry(i, gate, **kw):
    e = {"record_id": f"junshi-repro-{i}", "gate": gate,
         "artifact_ref": f"gate-artifact-{gate}", "deterministic": True,
         "seed_policy": "fixed", "seed_hash": h(f"seed-{gate}"),
         "input_hash": h(f"input-{gate}"), "output_hash": h(f"output-{gate}"),
         "rerun_output_hash": h(f"output-{gate}"),
         "environment_lock_hash": h("env-lock"), "rerun_count": 3,
         "nondeterminism_sources": [], "status": "active",
         "recorded_by": "liudi-seat", "verified_by": "sentinel",
         "recorded_at": f"2026-12-24T10:{i:02d}:00+08:00",
         "retired_reason": None, "contains_answer_key": False,
         "contains_sealed_content": False}
    e.update(kw)
    return e


def reg(items=None, **kw):
    if items is None:
        items = [entry(i + 1, g) for i, g in enumerate(GATES)]
    counts = {"total": len(items),
              "active": sum(e["status"] == "active" for e in items),
              "retired": sum(e["status"] == "retired" for e in items),
              "proposed": sum(e["status"] == "proposed" for e in items),
              "uncovered": 0, "incomplete": 0,
              "nondeterministic": sum(e["status"] == "active"
                                      and not e["deterministic"]
                                      for e in items)}
    r = {"set_id": "junshi-blind-v2",
         "registry_id": "junshi-blind-v2-reproducibility-1",
         "declared_at": "2026-12-24T12:00:00+08:00",
         "declared_by": "deeprhys-chair", "records": items,
         "declared_counts": counts, "registry_hash": "",
         "true_number": "0/31", "price": None, "synthetic": False,
         "flips_true_number": False, "lights_lit": 0}
    r.update(kw)
    if "declared_counts" not in kw:
        probe = copy.deepcopy(r)
        probe["registry_hash"] = m.registry_digest(probe)
        got = m.check_registry(probe)["counts"]
        for k in ("uncovered", "incomplete"):
            if k in got:
                counts[k] = got[k]
    r["registry_hash"] = m.registry_digest(r)
    return r


class Reproducibility(unittest.TestCase):
    def test_valid_all_gates(self):
        r = m.check_registry(reg())
        self.assertEqual(r["status"], "valid", r)
        self.assertEqual(r["true_number"], "0/31")
        self.assertFalse(r["flips_true_number"])
        self.assertIsNone(r["price"])
        self.assertEqual(r["lights_lit"], 0)

    def test_empty_pending(self):
        r = m.check_registry(reg([]))
        self.assertEqual(r["status"], "pending")
        self.assertIn("no_reproducibility_record", r["errors"])
        self.assertEqual(r["counts"]["uncovered"], 8)

    def test_missing_gate_uncovered(self):
        items = [entry(i + 1, g) for i, g in enumerate(GATES[:-1])]
        r = m.check_registry(reg(items))
        self.assertEqual(r["uncovered_gates"], ["registry"])

    def test_rerun_hash_differs(self):
        items = [entry(i + 1, g) for i, g in enumerate(GATES)]
        items[0]["rerun_output_hash"] = h("different-output")
        r = m.check_registry(reg(items))
        self.assertEqual(r["status"], "invalid")
        self.assertIn("junshi-repro-1", r["incomplete_ids"])
        self.assertIn("roles", r["uncovered_gates"])

    def test_nondeterministic_never_covers(self):
        items = [entry(i + 1, g) for i, g in enumerate(GATES)]
        items[0].update(deterministic=False,
                        nondeterminism_sources=["clock"])
        r = m.check_registry(reg(items))
        self.assertEqual(r["status"], "invalid")
        self.assertEqual(r["nondeterministic_ids"], ["junshi-repro-1"])
        self.assertEqual(r["counts"]["nondeterministic"], 1)

    def test_deterministic_with_sources_rejected(self):
        items = [entry(i + 1, g) for i, g in enumerate(GATES)]
        items[0]["nondeterminism_sources"] = ["network"]
        self.assertEqual(m.check_registry(reg(items))["status"], "invalid")

    def test_unknown_source_and_duplicates(self):
        items = [entry(i + 1, g) for i, g in enumerate(GATES)]
        items[0].update(deterministic=False,
                        nondeterminism_sources=["magic"])
        self.assertEqual(m.check_registry(reg(items))["status"], "invalid")
        items[0]["nondeterminism_sources"] = ["clock", "clock"]
        self.assertEqual(m.check_registry(reg(items))["status"], "invalid")

    def test_seed_policies(self):
        items = [entry(i + 1, g) for i, g in enumerate(GATES)]
        items[0]["seed_hash"] = None
        self.assertEqual(m.check_registry(reg(items))["status"], "invalid")
        items[0].update(seed_policy="derived_from_input",
                        seed_hash=h("derived"))
        self.assertEqual(m.check_registry(reg(items))["status"], "valid")
        items[0].update(seed_policy="not_applicable", seed_hash=None)
        self.assertEqual(m.check_registry(reg(items))["status"], "valid")
        items[0]["seed_hash"] = h("seed")
        self.assertEqual(m.check_registry(reg(items))["status"], "invalid")
        items[0].update(seed_policy="whatever", seed_hash=None)
        self.assertEqual(m.check_registry(reg(items))["status"], "invalid")

    def test_rerun_count_floor_and_bool(self):
        items = [entry(i + 1, g) for i, g in enumerate(GATES)]
        items[0]["rerun_count"] = 1
        self.assertEqual(m.check_registry(reg(items))["status"], "invalid")
        items[0]["rerun_count"] = True
        self.assertEqual(m.check_registry(reg(items))["status"], "invalid")
        items[0]["rerun_count"] = 2
        self.assertEqual(m.check_registry(reg(items))["status"], "valid")

    def test_hash_fields_64hex(self):
        for hf in ("input_hash", "output_hash", "environment_lock_hash"):
            items = [entry(i + 1, g) for i, g in enumerate(GATES)]
            items[0][hf] = "short"
            self.assertEqual(m.check_registry(reg(items))["status"],
                             "invalid", hf)

    def test_self_verified_and_pipeline_forbidden(self):
        items = [entry(i + 1, g) for i, g in enumerate(GATES)]
        items[0]["verified_by"] = "liudi-seat"
        self.assertEqual(m.check_registry(reg(items))["status"], "invalid")
        items[0].update(verified_by="sentinel",
                        recorded_by="junshi-pipeline")
        self.assertEqual(m.check_registry(reg(items))["status"], "invalid")

    def test_proposed_pending_no_verifier(self):
        items = [entry(i + 1, g) for i, g in enumerate(GATES)]
        items.append(entry(9, "roles", status="proposed", verified_by=None,
                           recorded_at="2026-12-24T10:09:00+08:00"))
        self.assertEqual(m.check_registry(reg(items))["status"], "pending")
        items[-1]["verified_by"] = "sentinel"
        self.assertEqual(m.check_registry(reg(items))["status"], "invalid")

    def test_retired_needs_reason(self):
        items = [entry(i + 1, g) for i, g in enumerate(GATES)]
        items.append(entry(9, "roles", status="retired",
                           recorded_at="2026-12-24T10:09:00+08:00"))
        self.assertEqual(m.check_registry(reg(items))["status"], "invalid")
        items[-1]["retired_reason"] = "superseded by locked rerun record"
        self.assertEqual(m.check_registry(reg(items))["status"], "valid")

    def test_duplicate_active_gate_and_id(self):
        items = [entry(i + 1, g) for i, g in enumerate(GATES)]
        items.append(entry(9, "roles",
                           recorded_at="2026-12-24T10:09:00+08:00"))
        self.assertEqual(m.check_registry(reg(items))["status"], "invalid")

    def test_recorded_at_order_and_tz(self):
        items = [entry(i + 1, g) for i, g in enumerate(GATES)]
        items[1]["recorded_at"] = "2026-12-24T09:00:00+08:00"
        self.assertEqual(m.check_registry(reg(items))["status"], "invalid")
        items[1]["recorded_at"] = "2026-12-24T10:02:00"
        self.assertEqual(m.check_registry(reg(items))["status"], "invalid")

    def test_credential_field_rejected_no_echo(self):
        r = reg()
        r["records"][0]["api_key"] = "should-not-echo"
        r["registry_hash"] = m.registry_digest(r)
        out = m.check_registry(r)
        self.assertEqual(out["status"], "invalid")
        self.assertNotIn("should-not-echo", str(out))

    def test_synthetic_price_flips_lights(self):
        for kw in ({"synthetic": True}, {"price": 1},
                   {"flips_true_number": True}, {"lights_lit": 1},
                   {"true_number": "1/31"}):
            self.assertEqual(m.check_registry(reg(**kw))["status"],
                             "invalid", kw)

    def test_declared_counts_bool_and_mismatch(self):
        r = reg()
        r["declared_counts"]["active"] = True
        r["registry_hash"] = m.registry_digest(r)
        self.assertEqual(m.check_registry(r)["status"], "invalid")
        r = reg()
        r["declared_counts"]["active"] = 7
        r["registry_hash"] = m.registry_digest(r)
        self.assertEqual(m.check_registry(r)["status"], "invalid")

    def test_registry_hash_tamper(self):
        r = reg()
        r["declared_by"] = "sentinel"
        self.assertEqual(m.check_registry(r)["status"], "invalid")

    def test_contains_flags(self):
        items = [entry(i + 1, g) for i, g in enumerate(GATES)]
        items[0]["contains_answer_key"] = True
        self.assertEqual(m.check_registry(reg(items))["status"], "invalid")

    def test_main_dry_run(self):
        self.assertEqual(m.main([]), 1)
        self.assertEqual(m.main(["/nonexistent/x.json"]), 2)


if __name__ == "__main__":
    unittest.main()
