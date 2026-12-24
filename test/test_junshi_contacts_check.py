import copy, unittest
from junshi_contacts_check import check_registry, registry_digest

GATES = ["roles", "seal", "questions", "rubric", "scoring", "judgement", "light", "registry"]


def contact(i, gate, **kw):
    c = {"contact_id": "junshi-contact-%d" % i, "gate": gate,
         "primary_seat": "liudi-seat", "backup_seat": "sentinel",
         "channel": "mesh_letter", "response_sla_minutes": 60,
         "escalate_to": "deeprhys-chair", "status": "active",
         "last_verified_at": "2026-12-24T20:00:00+08:00",
         "retire_reason": None, "contains_answer_key": False,
         "contains_sealed_content": False}
    c.update(kw)
    return c


def reg(contacts):
    counts = {"total": len(contacts),
              "active": sum(1 for c in contacts if c["status"] == "active"),
              "stale": sum(1 for c in contacts if c["status"] == "stale"),
              "retired": sum(1 for c in contacts if c["status"] == "retired"),
              "gates_covered": len({c["gate"] for c in contacts
                                    if c["status"] == "active" and c["gate"] != "other"}),
              "uncovered_gates": 8 - len({c["gate"] for c in contacts
                                          if c["status"] == "active" and c["gate"] != "other"})}
    r = {"set_id": "junshi-blind-v2", "registry_id": "junshi-blind-v2-contacts-1",
         "declared_at": "2026-12-24T21:00:00+08:00", "declared_by": "deeprhys-chair",
         "contacts": contacts, "declared_counts": counts, "registry_hash": "",
         "true_number": "0/31", "price": None, "synthetic": False,
         "flips_true_number": False, "lights_lit": 0}
    r["registry_hash"] = registry_digest(r)
    return r


def full():
    return [contact(i + 1, g) for i, g in enumerate(GATES)]


class T(unittest.TestCase):
    def test_ok(self):
        r = check_registry(reg(full()))
        self.assertEqual(r["status"], "ok", r)
        self.assertEqual(r["true_number"], "0/31")
        self.assertFalse(r["flips_true_number"])

    def test_uncovered_pending_named(self):
        r = check_registry(reg(full()[:3]))
        self.assertEqual(r["status"], "pending")
        self.assertIn("light", r["uncovered_gates"])

    def test_pipeline_seal_contact_rejected(self):
        cs = full(); cs[1]["primary_seat"] = "junshi-pipeline"
        self.assertEqual(check_registry(reg(cs))["status"], "invalid")

    def test_primary_equals_backup(self):
        cs = full(); cs[0]["backup_seat"] = "liudi-seat"
        self.assertEqual(check_registry(reg(cs))["status"], "invalid")

    def test_duplicate_active_gate(self):
        cs = full() + [contact(9, "roles")]
        self.assertEqual(check_registry(reg(cs))["status"], "invalid")

    def test_sla_bool_and_range(self):
        for bad in (True, 0, 1441, "60"):
            cs = full(); cs[0]["response_sla_minutes"] = bad
            self.assertEqual(check_registry(reg(cs))["status"], "invalid", bad)

    def test_stale_active_over_7d(self):
        cs = full(); cs[0]["last_verified_at"] = "2026-12-10T20:00:00+08:00"
        self.assertEqual(check_registry(reg(cs))["status"], "invalid")

    def test_stale_status_pending(self):
        cs = full(); cs[0]["status"] = "stale"
        r = check_registry(reg(cs))
        self.assertEqual(r["status"], "pending")

    def test_retired_needs_reason(self):
        cs = full() + [contact(9, "other", status="retired")]
        self.assertEqual(check_registry(reg(cs))["status"], "invalid")
        cs[-1]["retire_reason"] = "replaced by new roster"
        self.assertEqual(check_registry(reg(cs))["status"], "ok")

    def test_escalate_pipeline_rejected(self):
        cs = full(); cs[0]["escalate_to"] = "junshi-pipeline"
        self.assertEqual(check_registry(reg(cs))["status"], "invalid")

    def test_counts_mismatch(self):
        r = reg(full()); r["declared_counts"]["active"] = 7
        r["registry_hash"] = registry_digest(r)
        self.assertEqual(check_registry(r)["status"], "invalid")

    def test_hash_mismatch(self):
        r = reg(full()); r["contacts"][0]["channel"] = "seat_message"
        self.assertEqual(check_registry(r)["status"], "invalid")

    def test_credential_rejected_no_echo(self):
        r = reg(full()); r["api_token"] = "x"
        out = check_registry(r)
        self.assertEqual(out["status"], "invalid")
        self.assertNotIn('"x"', str(out["errors"]))

    def test_synthetic_and_price_and_lights(self):
        for k, v in (("synthetic", True), ("price", 1), ("lights_lit", 1),
                     ("flips_true_number", True), ("true_number", "1/31")):
            r = reg(full()); r[k] = v; r["registry_hash"] = registry_digest(r)
            self.assertEqual(check_registry(r)["status"], "invalid", k)

    def test_sealed_flags(self):
        cs = full(); cs[0]["contains_sealed_content"] = True
        self.assertEqual(check_registry(reg(cs))["status"], "invalid")

    def test_empty_invalid(self):
        self.assertEqual(check_registry(reg([]))["status"], "invalid")


if __name__ == "__main__":
    unittest.main()
