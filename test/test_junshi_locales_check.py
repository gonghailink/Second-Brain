import copy, hashlib, unittest
from junshi_locales_check import check_registry, registry_digest, GATES


def loc(i, gate, **kw):
    e = {"locale_id": f"junshi-locale-{i}", "gate": gate,
         "language_tag": "zh-Hans-CN", "timezone": "Asia/Shanghai",
         "utc_offset_minutes": 480, "encoding": "utf-8",
         "date_format": "iso8601", "number_decimal": ".",
         "first_day_of_week": 1, "status": "active",
         "recorded_by": "liudi-seat", "verified_by": "deeprhys-chair",
         "recorded_at": f"2026-12-24T10:{i:02d}:00+08:00",
         "locale_hash": hashlib.sha256(f"loc{i}".encode()).hexdigest(),
         "retired_reason": None,
         "contains_answer_key": False, "contains_sealed_content": False}
    e.update(kw)
    return e


def reg(items=None, counts=None, **kw):
    items = items if items is not None else [loc(i + 1, g) for i, g in enumerate(sorted(GATES))]
    r = {"set_id": "junshi-blind-v2", "registry_id": "junshi-blind-v2-locales-1",
         "declared_at": "2026-12-24T12:00:00+08:00",
         "declared_by": "deeprhys-chair", "locales": items,
         "declared_counts": counts or {"total": len(items),
             "active": sum(1 for e in items if e["status"] == "active"),
             "retired": sum(1 for e in items if e["status"] == "retired"),
             "proposed": sum(1 for e in items if e["status"] == "proposed"),
             "uncovered": len(GATES - {e["gate"] for e in items if e["status"] == "active"})},
         "registry_hash": "", "true_number": "0/31", "price": None,
         "synthetic": False, "flips_true_number": False, "lights_lit": 0}
    r.update(kw)
    r["registry_hash"] = registry_digest(r)
    return r


class T(unittest.TestCase):
    def test_valid_full_coverage(self):
        r = check_registry(reg())
        self.assertEqual(r["status"], "valid", r["errors"])
        self.assertEqual(r["true_number"], "0/31")
        self.assertFalse(r["flips_true_number"])

    def test_empty_pending(self):
        r = check_registry(reg(items=[], counts={"total": 0, "active": 0,
            "retired": 0, "proposed": 0, "uncovered": 8}))
        self.assertEqual(r["status"], "pending")
        self.assertIn("no_locale_record", r["errors"])

    def test_missing_gate_uncovered(self):
        items = [loc(i + 1, g) for i, g in enumerate(sorted(GATES)[:-1])]
        r = check_registry(reg(items))
        self.assertEqual(r["status"], "pending")
        self.assertEqual(len(r["uncovered_gates"]), 1)

    def test_bad_language_tag(self):
        items = [loc(i + 1, g) for i, g in enumerate(sorted(GATES))]
        items[0]["language_tag"] = "ZH_cn"
        self.assertEqual(check_registry(reg(items))["status"], "invalid")

    def test_bad_timezone(self):
        items = [loc(i + 1, g) for i, g in enumerate(sorted(GATES))]
        items[0]["timezone"] = "GMT+8"
        self.assertEqual(check_registry(reg(items))["status"], "invalid")

    def test_utc_nonzero_offset(self):
        items = [loc(i + 1, g) for i, g in enumerate(sorted(GATES))]
        items[0].update(timezone="UTC", utc_offset_minutes=480)
        self.assertEqual(check_registry(reg(items))["status"], "invalid")

    def test_offset_not_multiple_15(self):
        items = [loc(i + 1, g) for i, g in enumerate(sorted(GATES))]
        items[0]["utc_offset_minutes"] = 481
        self.assertEqual(check_registry(reg(items))["status"], "invalid")

    def test_offset_bool(self):
        items = [loc(i + 1, g) for i, g in enumerate(sorted(GATES))]
        items[0]["utc_offset_minutes"] = True
        self.assertEqual(check_registry(reg(items))["status"], "invalid")

    def test_non_utf8(self):
        items = [loc(i + 1, g) for i, g in enumerate(sorted(GATES))]
        items[0]["encoding"] = "gbk"
        self.assertEqual(check_registry(reg(items))["status"], "invalid")

    def test_non_iso_date(self):
        items = [loc(i + 1, g) for i, g in enumerate(sorted(GATES))]
        items[0]["date_format"] = "mdy"
        self.assertEqual(check_registry(reg(items))["status"], "invalid")

    def test_self_verified(self):
        items = [loc(i + 1, g) for i, g in enumerate(sorted(GATES))]
        items[0]["verified_by"] = "liudi-seat"
        self.assertEqual(check_registry(reg(items))["status"], "invalid")

    def test_pipeline_recorder(self):
        items = [loc(i + 1, g) for i, g in enumerate(sorted(GATES))]
        items[0]["recorded_by"] = "junshi-pipeline"
        self.assertEqual(check_registry(reg(items))["status"], "invalid")

    def test_duplicate_active_gate(self):
        items = [loc(i + 1, g) for i, g in enumerate(sorted(GATES))]
        items.append(loc(99, sorted(GATES)[0],
                         recorded_at="2026-12-24T11:00:00+08:00"))
        self.assertEqual(check_registry(reg(items))["status"], "invalid")

    def test_duplicate_hash(self):
        items = [loc(i + 1, g) for i, g in enumerate(sorted(GATES))]
        items[1]["locale_hash"] = items[0]["locale_hash"]
        self.assertEqual(check_registry(reg(items))["status"], "invalid")

    def test_proposed_pending(self):
        items = [loc(i + 1, g) for i, g in enumerate(sorted(GATES))]
        items.append(loc(50, "roles", status="proposed", verified_by=None,
                         recorded_at="2026-12-24T11:00:00+08:00"))
        self.assertEqual(check_registry(reg(items))["status"], "pending")

    def test_retired_needs_reason(self):
        items = [loc(i + 1, g) for i, g in enumerate(sorted(GATES))]
        items.append(loc(51, "roles", status="retired",
                         recorded_at="2026-12-24T11:00:00+08:00"))
        self.assertEqual(check_registry(reg(items))["status"], "invalid")

    def test_sealed_content_forbidden(self):
        items = [loc(i + 1, g) for i, g in enumerate(sorted(GATES))]
        items[0]["contains_sealed_content"] = True
        self.assertEqual(check_registry(reg(items))["status"], "invalid")

    def test_counts_mismatch(self):
        c = {"total": 8, "active": 8, "retired": 0, "proposed": 0, "uncovered": 0}
        c["active"] = 7
        self.assertEqual(check_registry(reg(counts=c))["status"], "invalid")

    def test_hash_tamper(self):
        r = reg()
        r["locales"][0]["timezone"] = "UTC"
        self.assertEqual(check_registry(r)["status"], "invalid")

    def test_credential_rejected_no_echo(self):
        r = reg()
        r["api_key"] = "should-not-echo"
        r["registry_hash"] = registry_digest(r)
        out = check_registry(r)
        self.assertEqual(out["status"], "invalid")
        self.assertNotIn("should-not-echo", str(out))

    def test_synthetic_and_flips(self):
        self.assertEqual(check_registry(reg(synthetic=True))["status"], "invalid")
        self.assertEqual(check_registry(reg(flips_true_number=True))["status"], "invalid")
        self.assertEqual(check_registry(reg(lights_lit=1))["status"], "invalid")
        self.assertEqual(check_registry(reg(price=15))["status"], "invalid")

    def test_recorded_after_declared(self):
        items = [loc(i + 1, g) for i, g in enumerate(sorted(GATES))]
        items[-1]["recorded_at"] = "2026-12-24T13:00:00+08:00"
        self.assertEqual(check_registry(reg(items))["status"], "invalid")


if __name__ == "__main__":
    unittest.main()
