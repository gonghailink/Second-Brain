import copy, hashlib, unittest
import junshi_licenses_check as m

GATES = ["roles", "seal", "questions", "rubric", "scoring",
         "judgement", "light", "registry"]


def h(s):
    return hashlib.sha256(s.encode()).hexdigest()


def entry(i, gate, **kw):
    e = {"license_id": f"junshi-lic-{i}", "gate": gate,
         "artifact_ref": f"gate-artifact-{gate}", "spdx_id": "MIT",
         "license_class": "permissive",
         "obligations": ["attribution", "notice"],
         "obligations_acknowledged": True, "commercial_use": True,
         "redistribution": True, "license_text_hash": h("mit-text"),
         "expires_at": None, "status": "active",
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
              "copyleft": sum(e["status"] == "active"
                              and e["license_class"] == "copyleft"
                              for e in items)}
    r = {"set_id": "junshi-blind-v2",
         "registry_id": "junshi-blind-v2-licenses-1",
         "declared_at": "2026-12-24T12:00:00+08:00",
         "declared_by": "deeprhys-chair", "licenses": items,
         "declared_counts": counts, "registry_hash": "",
         "true_number": "0/31", "price": None, "synthetic": False,
         "flips_true_number": False, "lights_lit": 0}
    r.update(kw)
    # derive uncovered/incomplete by a probe run when counts not overridden
    if "declared_counts" not in kw:
        probe = copy.deepcopy(r)
        probe["registry_hash"] = m.registry_digest(probe)
        got = m.check_registry(probe)["counts"]
        for k in ("uncovered", "incomplete"):
            if k in got:
                counts[k] = got[k]
    r["registry_hash"] = m.registry_digest(r)
    return r


class Licenses(unittest.TestCase):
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
        self.assertIn("no_license_record", r["errors"])
        self.assertEqual(r["counts"]["uncovered"], 8)

    def test_missing_gate_uncovered(self):
        items = [entry(i + 1, g) for i, g in enumerate(GATES[:-1])]
        r = m.check_registry(reg(items))
        self.assertEqual(r["uncovered_gates"], ["registry"])
        self.assertIn(r["status"], ("pending", "invalid"))

    def test_unknown_never_covers(self):
        items = [entry(i + 1, g) for i, g in enumerate(GATES)]
        items[0].update(spdx_id="LicenseRef-Unknown", license_class="unknown",
                        obligations=[])
        r = m.check_registry(reg(items))
        self.assertEqual(r["status"], "invalid")
        self.assertIn("junshi-lic-1", r["incomplete_ids"])
        self.assertIn("roles", r["uncovered_gates"])

    def test_spdx_class_mismatch(self):
        items = [entry(i + 1, g) for i, g in enumerate(GATES)]
        items[0]["spdx_id"] = "GPL-3.0-only"
        r = m.check_registry(reg(items))
        self.assertEqual(r["status"], "invalid")

    def test_apache_needs_patent_grant(self):
        items = [entry(i + 1, g) for i, g in enumerate(GATES)]
        items[0]["spdx_id"] = "Apache-2.0"
        r = m.check_registry(reg(items))
        self.assertEqual(r["status"], "invalid")
        items[0]["obligations"] = ["attribution", "notice", "patent_grant"]
        self.assertEqual(m.check_registry(reg(items))["status"], "valid")

    def test_copyleft_ack_and_obligations(self):
        items = [entry(i + 1, g) for i, g in enumerate(GATES)]
        items[0].update(spdx_id="GPL-3.0-only", license_class="copyleft",
                        obligations=["notice", "source_disclosure",
                                     "same_license"],
                        obligations_acknowledged=False)
        r = m.check_registry(reg(items))
        self.assertEqual(r["status"], "invalid")
        items[0]["obligations_acknowledged"] = True
        r = m.check_registry(reg(items))
        self.assertEqual(r["status"], "valid", r)
        self.assertEqual(r["copyleft_ids"], ["junshi-lic-1"])
        self.assertEqual(r["counts"]["copyleft"], 1)

    def test_proprietary_no_commercial(self):
        items = [entry(i + 1, g) for i, g in enumerate(GATES)]
        items[0].update(spdx_id="LicenseRef-Proprietary",
                        license_class="proprietary", obligations=["notice"])
        self.assertEqual(m.check_registry(reg(items))["status"], "invalid")
        items[0].update(commercial_use=False, redistribution=False)
        self.assertEqual(m.check_registry(reg(items))["status"], "valid")

    def test_public_domain_allows(self):
        items = [entry(i + 1, g) for i, g in enumerate(GATES)]
        items[0].update(spdx_id="CC0-1.0", license_class="public_domain",
                        obligations=[])
        self.assertEqual(m.check_registry(reg(items))["status"], "valid")
        items[0]["commercial_use"] = False
        self.assertEqual(m.check_registry(reg(items))["status"], "invalid")

    def test_expired_license(self):
        items = [entry(i + 1, g) for i, g in enumerate(GATES)]
        items[0]["expires_at"] = "2026-12-24T11:00:00+08:00"
        self.assertEqual(m.check_registry(reg(items))["status"], "invalid")
        items[0]["expires_at"] = "2027-12-24T11:00:00+08:00"
        self.assertEqual(m.check_registry(reg(items))["status"], "valid")

    def test_self_verified_forbidden(self):
        items = [entry(i + 1, g) for i, g in enumerate(GATES)]
        items[0]["verified_by"] = "liudi-seat"
        self.assertEqual(m.check_registry(reg(items))["status"], "invalid")

    def test_pipeline_seat_forbidden(self):
        items = [entry(i + 1, g) for i, g in enumerate(GATES)]
        items[0]["recorded_by"] = "junshi-pipeline"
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
        items[-1]["retired_reason"] = "superseded by mit relicense"
        self.assertEqual(m.check_registry(reg(items))["status"], "valid")

    def test_duplicate_active_gate(self):
        items = [entry(i + 1, g) for i, g in enumerate(GATES)]
        items.append(entry(9, "roles",
                           recorded_at="2026-12-24T10:09:00+08:00"))
        self.assertEqual(m.check_registry(reg(items))["status"], "invalid")

    def test_duplicate_obligations(self):
        items = [entry(i + 1, g) for i, g in enumerate(GATES)]
        items[0]["obligations"] = ["attribution", "attribution", "notice"]
        self.assertEqual(m.check_registry(reg(items))["status"], "invalid")

    def test_credential_field_rejected_no_echo(self):
        r = reg()
        r["licenses"][0]["api_key"] = "should-not-echo"
        r["registry_hash"] = m.registry_digest(r)
        out = m.check_registry(r)
        self.assertEqual(out["status"], "invalid")
        self.assertNotIn("should-not-echo", str(out))

    def test_synthetic_price_flips_lights(self):
        for kw in ({"synthetic": True}, {"price": 1},
                   {"flips_true_number": True}, {"lights_lit": 1},
                   {"true_number": "1/31"}):
            self.assertEqual(m.check_registry(reg(**kw))["status"], "invalid", kw)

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
        items[0]["contains_sealed_content"] = True
        self.assertEqual(m.check_registry(reg(items))["status"], "invalid")

    def test_main_dry_run(self):
        self.assertEqual(m.main([]), 1)
        self.assertEqual(m.main(["/nonexistent/x.json"]), 2)


if __name__ == "__main__":
    unittest.main()
