import hashlib, unittest
from junshi_deadlines_check import check_registry, registry_digest, main

H = lambda s: hashlib.sha256(s.encode()).hexdigest()
DECLARED = "2026-12-24T21:00:00+08:00"


def dl(n, **kw):
    d = {"deadline_id": f"junshi-deadline-{n}", "gate": "roles",
         "title": f"闸门期限第{n}件", "owner_seat": "liudi-seat",
         "due_at": "2026-12-24T20:00:00+08:00", "status": "met",
         "resolved_at": "2026-12-24T19:00:00+08:00",
         "evidence_hash": H(f"ev{n}"), "waiver_by": None,
         "rationale": "证据齐备期限内达成",
         "contains_answer_key": False, "contains_sealed_content": False}
    d.update(kw)
    return d


def fix(r):
    counts = {"total": len(r["deadlines"]), "open": 0, "met": 0,
              "missed": 0, "waived": 0, "overdue": 0, "late": 0}
    for d in r["deadlines"]:
        if d.get("status") in counts:
            counts[d["status"]] += 1
        if d.get("status") == "open" and str(d.get("due_at")) < DECLARED[:16]:
            counts["overdue"] += 1
        if d.get("status") == "met" and str(d.get("resolved_at")) > str(d.get("due_at")):
            counts["late"] += 1
    r["declared_counts"] = counts
    r["registry_hash"] = registry_digest(r)
    return r


def reg(deadlines):
    r = {"set_id": "junshi-blind-v2",
         "registry_id": "junshi-blind-v2-deadlines-1",
         "declared_at": DECLARED, "declared_by": "deeprhys-chair",
         "deadlines": deadlines, "declared_counts": {}, "registry_hash": "",
         "true_number": "0/31", "price": None, "synthetic": False,
         "flips_true_number": False, "lights_lit": 0}
    return fix(r)


def open_dl(n, **kw):
    base = dict(status="open", resolved_at=None, evidence_hash=None,
                waiver_by=None, rationale=None,
                due_at="2026-12-25T20:00:00+08:00")
    base.update(kw)
    return dl(n, **base)


class T(unittest.TestCase):
    def test_ok_met(self):
        r = check_registry(reg([dl(1)]))
        self.assertEqual(r["status"], "ok")
        self.assertEqual(r["true_number"], "0/31")
        self.assertIsNone(r["price"])
        self.assertFalse(r["flips_true_number"])
        self.assertEqual(r["lights_lit"], 0)

    def test_open_not_overdue_pending(self):
        r = check_registry(reg([open_dl(1)]))
        self.assertEqual(r["status"], "pending")
        self.assertEqual(r["overdue"], [])

    def test_open_overdue_named(self):
        r = check_registry(reg([open_dl(1, due_at="2026-12-24T10:00:00+08:00")]))
        self.assertEqual(r["status"], "pending")
        self.assertEqual(r["overdue"], ["junshi-deadline-1"])

    def test_open_carries_nothing(self):
        r = check_registry(reg([open_dl(1, evidence_hash=H("x"))]))
        self.assertEqual(r["status"], "invalid")

    def test_one_open_per_gate(self):
        r = check_registry(reg([open_dl(1), open_dl(2)]))
        self.assertEqual(r["status"], "invalid")
        r = check_registry(reg([open_dl(1), open_dl(2, gate="seal")]))
        self.assertEqual(r["status"], "pending")

    def test_pipeline_cannot_own(self):
        r = check_registry(reg([dl(1, owner_seat="junshi-pipeline")]))
        self.assertEqual(r["status"], "invalid")

    def test_met_needs_unique_evidence(self):
        self.assertEqual(check_registry(reg([dl(1, evidence_hash=None)]))["status"], "invalid")
        r = check_registry(reg([dl(1), dl(2, gate="seal", evidence_hash=H("ev1"))]))
        self.assertEqual(r["status"], "invalid")

    def test_met_late_named_pending(self):
        r = check_registry(reg([dl(1, resolved_at="2026-12-24T20:30:00+08:00")]))
        self.assertEqual(r["status"], "pending")
        self.assertEqual(r["late"], ["junshi-deadline-1"])

    def test_missed(self):
        d = dl(1, status="missed", evidence_hash=None,
               resolved_at="2026-12-24T20:30:00+08:00",
               rationale="期限已过未达成如实登记")
        self.assertEqual(check_registry(reg([d]))["status"], "pending")
        early = dl(1, status="missed", evidence_hash=None,
                   rationale="期限已过未达成如实登记")
        self.assertEqual(check_registry(reg([early]))["status"], "invalid")

    def test_waived_only_chair_helmsman(self):
        d = dl(1, status="waived", evidence_hash=None, waiver_by="liudi-seat",
               rationale="主席裁定豁免本闸期限")
        self.assertEqual(check_registry(reg([d]))["status"], "invalid")
        d["waiver_by"] = "user-helmsman"
        self.assertEqual(check_registry(reg([d]))["status"], "ok")

    def test_leak_flags(self):
        self.assertEqual(check_registry(reg([dl(1, contains_answer_key=True)]))["status"], "invalid")
        self.assertEqual(check_registry(reg([dl(1, contains_sealed_content=True)]))["status"], "invalid")

    def test_credential_rejected_not_echoed(self):
        x = reg([dl(1)])
        x["deadlines"][0]["api_key"] = "should-not-echo"
        fix(x)
        r = check_registry(x)
        self.assertEqual(r["status"], "invalid")
        self.assertTrue(any("credential" in e for e in r["errors"]))
        self.assertFalse(any("should-not-echo" in e for e in r["errors"]))

    def test_counts_and_hash(self):
        x = reg([dl(1)])
        x["declared_counts"]["met"] = 9
        x["registry_hash"] = registry_digest(x)
        self.assertEqual(check_registry(x)["status"], "invalid")
        x = reg([dl(1)])
        x["deadlines"][0]["title"] = "改口的期限标题"
        self.assertEqual(check_registry(x)["status"], "invalid")
        x = reg([dl(1)])
        x["declared_counts"]["met"] = True
        x["registry_hash"] = registry_digest(x)
        self.assertEqual(check_registry(x)["status"], "invalid")

    def test_synthetic_price_flips_lights(self):
        for k, v in [("synthetic", True), ("price", 1),
                     ("flips_true_number", True), ("lights_lit", 1),
                     ("true_number", "1/31")]:
            x = reg([dl(1)])
            x[k] = v
            x["registry_hash"] = registry_digest(x)
            self.assertEqual(check_registry(x)["status"], "invalid", k)

    def test_empty_and_main(self):
        x = reg([dl(1)])
        x["deadlines"] = []
        fix(x)
        r = check_registry(x)
        self.assertEqual(r["status"], "invalid")
        self.assertTrue(any("no_deadlines_record" in e for e in r["errors"]))
        self.assertEqual(main([]), 1)


if __name__ == "__main__":
    unittest.main()
