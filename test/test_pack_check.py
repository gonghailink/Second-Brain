import copy
import hashlib
import unittest

from pack_check import REQUIRED, check_pack, pack_digest


def h(text):
    return hashlib.sha256(text.encode()).hexdigest()


def make_item(kind, **over):
    item = {
        "kind": kind,
        "name": f"{kind}.json",
        "sha256": h(f"pack-{kind}"),
        "bytes": 1000 + len(kind),
        "version": 1,
        "produced_by": "liudi-seat",
        "produced_at": "2026-12-24T19:00:00+08:00",
        "contents_exposed": False,
    }
    item.update(over)
    return item


def make_pack(kinds=REQUIRED, **over):
    items = [make_item(k) for k in kinds]
    pack = {
        "pack_id": "semantic-evidence-pack-1",
        "item": "semantic_contrast100",
        "assembled_by": "liudi-seat",
        "assembled_at": "2026-12-24T20:00:00+08:00",
        "verified_by": "sentinel",
        "verified_at": "2026-12-24T20:05:00+08:00",
        "declared_total_items": len(items),
        "declared_total_bytes": sum(i["bytes"] for i in items),
        "price": None,
        "items": items,
    }
    pack.update(over)
    pack["pack_hash"] = pack_digest(pack)
    return pack


def reseal(pack):
    pack["declared_total_items"] = len(pack["items"])
    pack["declared_total_bytes"] = sum(i["bytes"]
                                       for i in pack["items"]
                                       if isinstance(i.get("bytes"),
                                                     int))
    pack["pack_hash"] = pack_digest(pack)
    return pack


class PackCheckTest(unittest.TestCase):
    def test_valid_full_pack(self):
        r = check_pack(make_pack())
        self.assertEqual(r["verdict"], "pack_valid")
        self.assertEqual(r["total_items"], len(REQUIRED))
        self.assertEqual(r["missing_kinds"], [])
        self.assertFalse(r["flips_true_number"])
        self.assertEqual(r["true_number"], "0/68")

    def test_absent_pack_honest(self):
        r = check_pack(None)
        self.assertEqual(r["verdict"], "no_pack")
        self.assertEqual(r["contrast"], "0/100")

    def test_synthetic_never_counts(self):
        r = check_pack(make_pack(synthetic=True))
        self.assertEqual(r["verdict"], "synthetic_not_counted")

    def test_missing_kind_incomplete_named(self):
        kinds = [k for k in REQUIRED if k != "scores"]
        r = check_pack(make_pack(kinds=kinds))
        self.assertEqual(r["verdict"], "pack_incomplete")
        self.assertEqual(r["missing_kinds"], ["scores"])

    def test_optional_kind_allowed_once(self):
        pack = make_pack(kinds=list(REQUIRED) + ["verify_register"])
        self.assertEqual(check_pack(pack)["verdict"], "pack_valid")

    def test_duplicate_kind_invalid(self):
        pack = make_pack()
        pack["items"].append(make_item("scores", name="scores2.json",
                                       sha256=h("other-scores")))
        r = check_pack(reseal(pack))
        self.assertEqual(r["verdict"], "invalid_pack")

    def test_one_hash_two_kinds_invalid(self):
        pack = make_pack()
        pack["items"][1]["sha256"] = pack["items"][0]["sha256"]
        r = check_pack(reseal(pack))
        self.assertEqual(r["verdict"], "invalid_pack")

    def test_duplicate_name_invalid(self):
        pack = make_pack()
        pack["items"][1]["name"] = pack["items"][0]["name"]
        r = check_pack(reseal(pack))
        self.assertEqual(r["verdict"], "invalid_pack")

    def test_unknown_kind_invalid(self):
        pack = make_pack()
        pack["items"].append(make_item("mystery"))
        r = check_pack(reseal(pack))
        self.assertEqual(r["verdict"], "invalid_pack")

    def test_assembler_self_verify_invalid(self):
        r = check_pack(make_pack(verified_by="liudi-seat"))
        self.assertEqual(r["verdict"], "invalid_pack")

    def test_verify_before_assembly_invalid(self):
        r = check_pack(make_pack(
            verified_at="2026-12-24T19:59:00+08:00"))
        self.assertEqual(r["verdict"], "invalid_pack")

    def test_produced_after_assembly_invalid(self):
        pack = make_pack()
        pack["items"][0]["produced_at"] = "2026-12-24T21:00:00+08:00"
        r = check_pack(reseal(pack))
        self.assertEqual(r["verdict"], "invalid_pack")

    def test_sealed_contents_exposed_invalid(self):
        pack = make_pack()
        for it in pack["items"]:
            if it["kind"] == "blind_responses":
                it["contents_exposed"] = True
        r = check_pack(reseal(pack))
        self.assertEqual(r["verdict"], "invalid_pack")

    def test_declared_totals_drift_invalid(self):
        pack = make_pack()
        pack["declared_total_bytes"] += 1
        pack["pack_hash"] = pack_digest(pack)
        r = check_pack(pack)
        self.assertEqual(r["verdict"], "invalid_pack")

    def test_pack_hash_tamper_invalid(self):
        pack = make_pack()
        pack["items"][0]["version"] = 2
        r = check_pack(pack)
        self.assertEqual(r["verdict"], "invalid_pack")

    def test_case_cross_check(self):
        pack = make_pack()
        good = {"pack_hash": h("pack-case_pack")}
        self.assertEqual(check_pack(pack, case=good)["verdict"],
                         "pack_valid")
        bad = {"pack_hash": h("stale-case-pack")}
        self.assertEqual(check_pack(pack, case=bad)["verdict"],
                         "invalid_pack")

    def test_forbidden_field_rejected(self):
        pack = make_pack()
        pack["items"][0]["seal_key"] = "x"
        r = check_pack(reseal(pack))
        self.assertEqual(r["verdict"], "invalid_pack")
        self.assertNotIn('"x"', str(r["errors"]))

    def test_price_and_future_invalid(self):
        self.assertEqual(check_pack(make_pack(price=1))["verdict"],
                         "invalid_pack")
        r = check_pack(make_pack(),
                       as_of="2026-12-24T19:00:00+08:00")
        self.assertEqual(r["verdict"], "invalid_pack")

    def test_path_name_invalid(self):
        pack = make_pack()
        pack["items"][0]["name"] = "../registry.json"
        r = check_pack(reseal(pack))
        self.assertEqual(r["verdict"], "invalid_pack")


if __name__ == "__main__":
    unittest.main()
