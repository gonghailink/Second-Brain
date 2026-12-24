import copy, hashlib, json, tempfile, unittest
from pathlib import Path
import registry_check as rc


def good(present=2):
    entries = []
    for i, (stage, fname) in enumerate(rc.STAGES):
        if i < present:
            entries.append({"stage": stage, "file": fname,
                            "status": "present",
                            "sha256": f"{i + 1:064x}", "bytes": 100 + i,
                            "recorded_at":
                                f"2026-12-24T{10 + i:02d}:00:00+08:00"})
        else:
            entries.append({"stage": stage, "file": fname,
                            "status": "absent", "sha256": None,
                            "bytes": None, "recorded_at": None})
    g = {"set_id": "junshi-blind-v2",
         "registry_id": "junshi-blind-v2-registry-1",
         "registered_by": "deeprhys-chair",
         "registered_at": "2026-12-24T23:00:00+08:00",
         "entries": entries,
         "declared_present_count": present,
         "declared_current_stage":
             rc.STAGES[present - 1][0] if present else None,
         "true_number": "0/31", "price": None, "supersedes": None}
    g["entries_hash"] = rc.entries_hash(entries)
    return g


def rehash(g):
    g["entries_hash"] = rc.entries_hash(g["entries"])
    return g


class RegistryCheck(unittest.TestCase):
    def test_no_registration_holds(self):
        r = rc.validate(None)
        self.assertEqual(r["status"], "HOLD_NOT_REGISTERED")
        self.assertEqual(r["missing"], 3)
        self.assertEqual(r["true_number"], "0/31")
        self.assertFalse(r["flips_true_number"])
        self.assertIsNone(r["price"])

    def test_good_prefix_valid_never_flips(self):
        r = rc.validate(good(2))
        self.assertEqual(r["status"], "VALID_REGISTRY", r["errors"])
        self.assertEqual(r["present_count"], 2)
        self.assertEqual(r["current_stage"], "capability")
        self.assertEqual(r["true_number"], "0/31")
        full = rc.validate(good(11))
        self.assertEqual(full["status"], "VALID_REGISTRY", full["errors"])
        self.assertEqual(full["current_stage"], "lights")

    def test_empty_registry_holds_no_progress(self):
        r = rc.validate(good(0))
        self.assertEqual(r["status"], "HOLD_EMPTY_REGISTRY")
        self.assertEqual(r["present_count"], 0)

    def test_skipped_stage_invalid(self):
        g = good(1)
        e = g["entries"][2]
        e.update(status="present", sha256="f" * 64, bytes=10,
                 recorded_at="2026-12-24T12:00:00+08:00")
        g["declared_present_count"] = 2
        g["declared_current_stage"] = "authoring_order"
        r = rc.validate(rehash(g))
        self.assertEqual(r["status"], "INVALID")
        self.assertTrue(any("skipped" in x for x in r["errors"]))

    def test_stage_order_and_file_fixed(self):
        g = good(2)
        g["entries"][0], g["entries"][1] = g["entries"][1], g["entries"][0]
        self.assertEqual(rc.validate(rehash(g))["status"], "INVALID")
        g = good(2)
        g["entries"][0]["file"] = "ROLES.draft.json"
        self.assertEqual(rc.validate(rehash(g))["status"], "INVALID")
        g = good(2)
        g["entries"] = g["entries"][:-1]
        self.assertEqual(rc.validate(rehash(g))["status"], "INVALID")

    def test_absent_must_not_carry_artifact_fields(self):
        g = good(1)
        g["entries"][1]["sha256"] = "a" * 64
        r = rc.validate(rehash(g))
        self.assertEqual(r["status"], "INVALID")
        self.assertTrue(any("absent" in x for x in r["errors"]))

    def test_present_fields_strict(self):
        for mutate in (
                lambda e: e.update(sha256="A" * 64),
                lambda e: e.update(sha256="abc"),
                lambda e: e.update(bytes=0),
                lambda e: e.update(bytes=True),
                lambda e: e.update(recorded_at="2026-12-24T10:00:00"),
                lambda e: e.update(status="done")):
            g = good(1)
            mutate(g["entries"][0])
            self.assertEqual(rc.validate(rehash(g))["status"], "INVALID")

    def test_duplicate_hash_copy_masquerade(self):
        g = good(2)
        g["entries"][1]["sha256"] = g["entries"][0]["sha256"]
        r = rc.validate(rehash(g))
        self.assertEqual(r["status"], "INVALID")
        self.assertTrue(any("duplicates" in x for x in r["errors"]))

    def test_recorded_at_strictly_increasing_and_before_registry(self):
        g = good(2)
        g["entries"][1]["recorded_at"] = g["entries"][0]["recorded_at"]
        self.assertEqual(rc.validate(rehash(g))["status"], "INVALID")
        g = good(1)
        g["registered_at"] = "2026-12-24T09:00:00+08:00"
        self.assertEqual(rc.validate(g)["status"], "INVALID")

    def test_declared_and_entries_hash_drift(self):
        g = good(2)
        g["declared_present_count"] = 3
        self.assertEqual(rc.validate(g)["status"], "INVALID")
        g = good(2)
        g["declared_current_stage"] = "seal"
        self.assertEqual(rc.validate(g)["status"], "INVALID")
        g = good(2)
        g["entries"][0]["bytes"] = 999  # 不重算 entries_hash
        r = rc.validate(g)
        self.assertEqual(r["status"], "INVALID")
        self.assertTrue(any("entries_hash" in x for x in r["errors"]))

    def test_chair_only_template_synthetic_voided_price(self):
        for mutate in (
                lambda g: g.update(registered_by="liudi-seat"),
                lambda g: g.update(_template=True),
                lambda g: g.update(synthetic=True),
                lambda g: g.update(voided=True),
                lambda g: g.update(price=1),
                lambda g: g.update(true_number="2/31"),
                lambda g: g.update(flips_true_number=True),
                lambda g: g.update(registry_id="registry-1"),
                lambda g: g.update(supersedes=g["registry_id"])):
            g = good(1)
            mutate(g)
            self.assertEqual(rc.validate(g)["status"], "INVALID")

    def test_disk_cross_check(self):
        g = good(1)
        disk = {"roles": {"sha256": g["entries"][0]["sha256"],
                          "bytes": g["entries"][0]["bytes"]}}
        self.assertEqual(rc.validate(g, disk)["status"], "VALID_REGISTRY")
        self.assertEqual(rc.validate(g, {})["status"], "INVALID")
        bad = {"roles": {"sha256": "e" * 64, "bytes": 100}}
        self.assertEqual(rc.validate(g, bad)["status"], "INVALID")
        extra = dict(disk, seal={"sha256": "d" * 64, "bytes": 5})
        r = rc.validate(g, extra)
        self.assertEqual(r["status"], "INVALID")
        self.assertTrue(any("unregistered" in x for x in r["errors"]))

    def test_credential_field_rejected_not_echoed(self):
        g = good(1)
        g["entries"][0]["api_key"] = "should-not-echo"
        r = rc.validate(rehash(g))
        self.assertEqual(r["status"], "INVALID")
        self.assertNotIn("should-not-echo", json.dumps(r))

    def test_cli_exit_codes(self):
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            self.assertEqual(rc.main(["--registry",
                                      str(root / "REGISTRY.json")]), 1)
            (root / "REGISTRY.json").write_text(json.dumps(good(0)))
            self.assertEqual(rc.main(["--registry",
                                      str(root / "REGISTRY.json")]), 1)
            # 真文件互证: ROLES.json 实件与登记对平才 VALID
            raw = b'{"set_id":"junshi-blind-v2"}'
            (root / "ROLES.json").write_bytes(raw)
            g = good(1)
            g["entries"][0].update(
                sha256=hashlib.sha256(raw).hexdigest(), bytes=len(raw))
            (root / "REGISTRY.json").write_text(json.dumps(rehash(g)))
            self.assertEqual(rc.main(["--registry",
                                      str(root / "REGISTRY.json"),
                                      "--verify-root", td]), 0)
            (root / "REGISTRY.json").write_text("{broken")
            self.assertEqual(rc.main(["--registry",
                                      str(root / "REGISTRY.json")]), 2)


if __name__ == "__main__":
    unittest.main()
