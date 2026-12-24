import copy, hashlib, unittest
from junshi_templates_check import check_registry, registry_digest, GATES

def h(n): return hashlib.sha256(str(n).encode()).hexdigest()
def item(i, gate, **kw):
    e = {"template_id": f"junshi-template-{i}", "gate": gate,
         "template_ref": f"templates/{gate}-register.md", "template_hash": h(i),
         "format": "markdown", "placeholders": ["gate_name", "recorded_at"],
         "required_sections": ["header", "body"], "status": "active",
         "recorded_by": "liudi-seat", "verified_by": "sentinel",
         "recorded_at": "2026-12-25T00:00:00+08:00", "retired_reason": None,
         "contains_answer_key": False, "contains_sealed_content": False}
    e.update(kw); return e
def reg(items=None, counts=None, **kw):
    items = items if items is not None else [item(i+1, g) for i, g in enumerate(sorted(GATES))]
    if counts is None:
        counts = {"total": len(items),
                  "active": sum(e["status"] == "active" for e in items),
                  "retired": sum(e["status"] == "retired" for e in items),
                  "proposed": sum(e["status"] == "proposed" for e in items),
                  "uncovered": 0, "incomplete": 0}
    r = {"set_id": "junshi-blind-v2", "registry_id": "junshi-blind-v2-templates-1",
         "declared_at": "2026-12-25T01:00:00+08:00", "declared_by": "deeprhys-chair",
         "templates": items, "declared_counts": counts, "registry_hash": "",
         "true_number": "0/31", "price": None, "synthetic": False,
         "flips_true_number": False, "lights_lit": 0}
    r.update(kw); r["registry_hash"] = registry_digest(r); return r

class T(unittest.TestCase):
    def test_valid(self):
        r = check_registry(reg()); self.assertEqual(r["status"], "valid", r)
        self.assertFalse(r["flips_true_number"]); self.assertEqual(r["true_number"], "0/31")
    def test_empty_pending(self):
        r = check_registry(reg([])); self.assertEqual(r["status"], "pending")
        self.assertEqual(len(r["uncovered_gates"]), 8)
    def test_missing_gate(self):
        items = [item(i+1, g) for i, g in enumerate(sorted(GATES)[:-1])]
        c = {"total": 7, "active": 7, "retired": 0, "proposed": 0, "uncovered": 1, "incomplete": 0}
        r = check_registry(reg(items, c)); self.assertEqual(r["status"], "pending")
    def test_self_verified(self):
        items = [item(i+1, g) for i, g in enumerate(sorted(GATES))]
        items[0]["verified_by"] = "liudi-seat"
        c = {"total": 8, "active": 8, "retired": 0, "proposed": 0, "uncovered": 1, "incomplete": 1}
        self.assertEqual(check_registry(reg(items, c))["status"], "invalid")
    def test_pipeline_recorder_rejected(self):
        items = [item(i+1, g) for i, g in enumerate(sorted(GATES))]
        items[0]["recorded_by"] = "junshi-pipeline"
        self.assertEqual(check_registry(reg(items))["status"], "invalid")
    def test_bad_placeholder(self):
        items = [item(i+1, g) for i, g in enumerate(sorted(GATES))]
        items[0]["placeholders"] = ["GateName"]
        c = {"total": 8, "active": 8, "retired": 0, "proposed": 0, "uncovered": 1, "incomplete": 1}
        self.assertEqual(check_registry(reg(items, c))["status"], "invalid")
    def test_sealed_placeholder(self):
        items = [item(i+1, g) for i, g in enumerate(sorted(GATES))]
        items[0]["placeholders"] = ["answer_key"]
        c = {"total": 8, "active": 8, "retired": 0, "proposed": 0, "uncovered": 1, "incomplete": 1}
        self.assertEqual(check_registry(reg(items, c))["status"], "invalid")
    def test_empty_sections(self):
        items = [item(i+1, g) for i, g in enumerate(sorted(GATES))]
        items[0]["required_sections"] = []
        c = {"total": 8, "active": 8, "retired": 0, "proposed": 0, "uncovered": 1, "incomplete": 1}
        self.assertEqual(check_registry(reg(items, c))["status"], "invalid")
    def test_dup_active_hash(self):
        items = [item(i+1, g) for i, g in enumerate(sorted(GATES))]
        items[1]["template_hash"] = items[0]["template_hash"]
        c = {"total": 8, "active": 8, "retired": 0, "proposed": 0, "uncovered": 1, "incomplete": 1}
        self.assertEqual(check_registry(reg(items, c))["status"], "invalid")
    def test_second_active_same_gate(self):
        items = [item(i+1, g) for i, g in enumerate(sorted(GATES))]
        items.append(item(99, sorted(GATES)[0]))
        c = {"total": 9, "active": 9, "retired": 0, "proposed": 0, "uncovered": 0, "incomplete": 1}
        self.assertEqual(check_registry(reg(items, c))["status"], "invalid")
    def test_proposed_pending(self):
        items = [item(i+1, g) for i, g in enumerate(sorted(GATES))]
        items.append(item(99, "roles", status="proposed", verified_by=None))
        r = check_registry(reg(items)); self.assertEqual(r["status"], "pending", r)
    def test_proposed_with_verifier(self):
        items = [item(i+1, g) for i, g in enumerate(sorted(GATES))]
        items.append(item(99, "roles", status="proposed"))
        self.assertEqual(check_registry(reg(items))["status"], "invalid")
    def test_retired_needs_reason(self):
        items = [item(i+1, g) for i, g in enumerate(sorted(GATES))]
        items.append(item(99, "roles", status="retired", verified_by=None))
        self.assertEqual(check_registry(reg(items))["status"], "invalid")
    def test_credential_rejected_no_echo(self):
        r = reg(); r["templates"][0]["api_key"] = "should-not-echo"
        r["registry_hash"] = registry_digest(r)
        out = check_registry(r); self.assertEqual(out["status"], "invalid")
        self.assertNotIn("should-not-echo", str(out))
    def test_price_and_flips(self):
        self.assertEqual(check_registry(reg(price=1))["status"], "invalid")
        self.assertEqual(check_registry(reg(flips_true_number=True))["status"], "invalid")
        self.assertEqual(check_registry(reg(lights_lit=1))["status"], "invalid")
        self.assertEqual(check_registry(reg(true_number="1/31"))["status"], "invalid")
    def test_hash_tamper(self):
        r = reg(); r["declared_by"] = "sentinel"
        self.assertEqual(check_registry(r)["status"], "invalid")
    def test_counts_bool(self):
        c = {"total": True, "active": 8, "retired": 0, "proposed": 0, "uncovered": 0, "incomplete": 0}
        self.assertEqual(check_registry(reg(counts=c))["status"], "invalid")
    def test_answer_key_flag(self):
        items = [item(i+1, g) for i, g in enumerate(sorted(GATES))]
        items[0]["contains_answer_key"] = True
        self.assertEqual(check_registry(reg(items))["status"], "invalid")

if __name__ == "__main__":
    unittest.main()
