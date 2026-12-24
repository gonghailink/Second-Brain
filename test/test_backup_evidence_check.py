import copy
import hashlib
import unittest
from datetime import datetime, timedelta, timezone

import backup_evidence_check as ev
import ledger_check

CST = timezone(timedelta(hours=8))
AS_OF = datetime(2026, 12, 24, 20, 0, tzinfo=CST)


def sha(seed):
    return hashlib.sha256(seed.encode()).hexdigest()


def make_items(proofs=None, kinds=("receipt", "readback")):
    items = []
    n = 0
    for proof in (proofs or ledger_check.PROOFS):
        for kind in kinds:
            n += 1
            items.append({
                "evidence_id": f"backup-evidence-2026-12-24-ev{n:02d}",
                "proof": proof, "kind": kind,
                "sha256": sha(f"{proof}-{kind}"),
                "bytes": 1000 + n,
                "captured_at": f"2026-12-24T{8 + n:02d}:00:00+08:00",
                "collector": "sentinel",
                "source_ref": f"local-receipt-{proof}-{kind}"})
    return items


def make_bundle(items=None, **kw):
    items = make_items() if items is None else items
    covered, total, _ = ev.derive(items)
    rec = {"evidence_version": 1, "kind": ev.EVIDENCE_KIND,
           "bundle_id": "backup-bundle-2026-12-24-abcd",
           "compiled_at": "2026-12-24T19:00:00+08:00",
           "compiler": "deeprhys-chair", "items": items,
           "declared_item_count": len(items),
           "declared_total_bytes": total,
           "declared_proofs_covered": covered, "synthetic": False}
    rec.update(kw)
    rec["bundle_hash"] = ev.bundle_hash(rec)
    return rec


def make_ledger(pass_proof=None, evidence_sha=None):
    entries = []
    for i, p in enumerate(ledger_check.PROOFS):
        status = "pass" if p == pass_proof else "not_pass"
        entries.append({
            "seq": i + 1, "proof": p, "status": status,
            "evidence_sha256": evidence_sha if status == "pass" else None,
            "checked_at": f"2026-12-24T1{i}:00:00+08:00",
            "checker": "sentinel", "executor": "deeprhys-chair",
            "approval_ref": "approval-backup-decision-2026-12-24-abcd"
            if status == "pass" and p in ledger_check.RESERVED_PROOFS
            else None,
            "blocker": None})
    current = ledger_check.derive_current(entries)
    n = sum(1 for s in current.values() if s == "pass")
    return {"ledger_version": 1, "kind": ledger_check.LEDGER_KIND,
            "declared_entry_count": len(entries),
            "declared_pass_count": n, "declared_true_number": f"{n}/4",
            "declared_current": current, "entries": entries,
            "synthetic": False,
            "ledger_hash": ledger_check.ledger_hash(entries)}


class BackupEvidenceCheckTest(unittest.TestCase):
    def ok(self, rec, **kw):
        r = ev.check(rec, as_of=AS_OF, **kw)
        self.assertTrue(r["ok"], r)
        self.assertFalse(r["flips_true_number"])
        self.assertEqual(r["true_number"], "0/4")
        self.assertIsNone(r["price"])
        return r

    def bad(self, rec, needle, **kw):
        r = ev.check(rec, as_of=AS_OF, **kw)
        self.assertFalse(r["ok"], r)
        self.assertIn(needle, " ".join(r["issues"]))
        return r

    def test_complete_bundle_ok(self):
        r = self.ok(make_bundle())
        self.assertEqual(r["verdict"], "evidence_complete")
        self.assertEqual(r["derived_item_count"], 8)
        self.assertEqual(r["missing_proofs"], [])

    def test_empty_no_evidence(self):
        r = ev.check(None, as_of=AS_OF)
        self.assertEqual(r["verdict"], "no_evidence")
        self.assertFalse(r["ok"])

    def test_missing_proof_incomplete(self):
        items = make_items(proofs=ledger_check.PROOFS[:3])
        r = self.bad(make_bundle(items), "无证据覆盖")
        self.assertEqual(r["verdict"], "incomplete_coverage")
        self.assertEqual(r["missing_proofs"], ["version_deploy"])

    def test_single_kind_per_proof_incomplete(self):
        items = make_items(kinds=("screenshot",))
        r = self.bad(make_bundle(items), "至少 2 种")
        self.assertEqual(r["verdict"], "incomplete_coverage")

    def test_duplicate_sha_rejected(self):
        items = make_items()
        items[1]["sha256"] = items[0]["sha256"]
        self.bad(make_bundle(items), "同一证据冒充多份")

    def test_duplicate_id_rejected(self):
        items = make_items()
        items[1]["evidence_id"] = items[0]["evidence_id"]
        self.bad(make_bundle(items), "同一证据冒充多件")

    def test_declared_count_inflated_rejected(self):
        self.bad(make_bundle(declared_item_count=99), "declared_item_count")

    def test_declared_bytes_inflated_rejected(self):
        self.bad(make_bundle(declared_total_bytes=1), "declared_total_bytes")

    def test_declared_coverage_inflated_rejected(self):
        items = make_items(proofs=ledger_check.PROOFS[:2])
        rec = make_bundle(items,
                          declared_proofs_covered=sorted(ledger_check.PROOFS))
        self.bad(rec, "覆盖不许注水")

    def test_tampered_bundle_hash_rejected(self):
        rec = make_bundle()
        rec["items"][0]["bytes"] = 999999
        self.bad(rec, "索引后换件")

    def test_captured_after_compiled_rejected(self):
        items = make_items()
        items[-1]["captured_at"] = "2026-12-24T19:30:00+08:00"
        self.bad(make_bundle(items), "未采集先入包")

    def test_captured_out_of_order_rejected(self):
        items = make_items()
        items[0]["captured_at"], items[1]["captured_at"] = \
            items[1]["captured_at"], items[0]["captured_at"]
        self.bad(make_bundle(items), "倒流")

    def test_zero_bytes_rejected(self):
        items = make_items()
        items[0]["bytes"] = 0
        self.bad(make_bundle(items), "bytes 须为")

    def test_synthetic_never_counts(self):
        r = self.bad(make_bundle(synthetic=True), "永不计真")
        self.assertEqual(r["verdict"], "synthetic")

    def test_stale_evidence_rejected(self):
        items = make_items()
        for i, item in enumerate(items):
            item["evidence_id"] = f"backup-evidence-2026-11-01-ev{i:02d}"
            item["captured_at"] = f"2026-11-01T{8 + i:02d}:00:00+08:00"
        rec = make_bundle(items, bundle_id="backup-bundle-2026-11-01-abcd",
                          compiled_at="2026-11-01T19:00:00+08:00")
        r = self.bad(rec, "过期")
        self.assertEqual(r["verdict"], "stale_evidence")

    def test_credential_field_rejected_no_echo(self):
        rec = make_bundle()
        rec["items"][0]["passphrase"] = "should-not-echo"
        rec["bundle_hash"] = ev.bundle_hash(rec)
        r = self.bad(rec, "凭证形态字段拒绝")
        self.assertNotIn("should-not-echo", " ".join(r["issues"]))

    def test_ledger_pass_evidence_present_ok(self):
        proof = "sync_handler_enable"
        led = make_ledger(proof, sha(f"{proof}-receipt"))
        self.ok(make_bundle(), ledger=led)

    def test_ledger_pass_evidence_missing_rejected(self):
        led = make_ledger("sync_handler_enable", sha("not-in-bundle"))
        self.bad(make_bundle(), "证据与总账漂移", ledger=led)

    def test_invalid_ledger_rejected(self):
        led = make_ledger()
        bad_led = copy.deepcopy(led)
        bad_led["declared_pass_count"] = 4
        self.bad(make_bundle(), "总账本身无效", ledger=bad_led)


if __name__ == "__main__":
    unittest.main()
