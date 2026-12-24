import copy, hashlib, json, os, subprocess, sys, unittest
from datetime import datetime, timedelta, timezone

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import backup_merkle_check as m

CST = timezone(timedelta(hours=8))
NOW = datetime.now(CST)


def h(text):
    return hashlib.sha256(text.encode()).hexdigest()


def entry(proof, leaf=100, total=100, verified=100, mismatches=0, algorithm="sha256",
          status="sealed", note=None, age_hours=2, suffix=""):
    return {
        "merkle_id": "merkle-" + proof + suffix,
        "proof_ref": proof,
        "package_hash": h("pkg-" + proof + suffix),
        "root_hash": h("root-" + proof + suffix),
        "leaf_count": leaf,
        "declared_tree_height": m.tree_height(leaf) if isinstance(leaf, int) and not isinstance(leaf, bool) and leaf >= 1 else 0,
        "inclusion_proofs_total": total,
        "inclusion_proofs_verified": verified,
        "inclusion_mismatches": mismatches,
        "declared_inclusion_pct": (verified * 100.0 / total) if total else 0,
        "declared_unverified_proofs": total - verified,
        "algorithm": algorithm,
        "rooted_at": (NOW - timedelta(hours=age_hours)).isoformat(),
        "declared_age_hours": age_hours,
        "status": status,
        "note": note,
    }


def register(entries=None, **over):
    if entries is None:
        entries = [entry(p) for p in m.PROOFS]
    reg = {
        "merkle_version": 1,
        "kind": m.KIND,
        "register_id": "merkle-reg-1",
        "checked_at": NOW.isoformat(),
        "compiled_by": "deeprhys-chair",
        "verified_by": "sentinel",
        "synthetic": False,
        "min_inclusion_pct": 90,
        "max_age_hours": 72,
        "full_verify_max_leaves": 1024,
        "entries": entries,
        "declared_total": len(entries),
        "declared_missing_proofs": [],
        "declared_attention": 0,
        "declared_unready": 0,
        "public_claim": False,
        "merkle_hash": "",
        "price": None,
    }
    reg.update(over)
    reg["merkle_hash"] = m.canonical_hash(reg)
    return reg


def refresh(reg):
    reg["merkle_hash"] = m.canonical_hash(reg)
    return reg


class MerkleCheckTest(unittest.TestCase):
    def test_full_coverage_ok(self):
        r = m.validate(register(), now=NOW)
        self.assertTrue(r["ok"], r)
        self.assertEqual(r["covered_proofs"], list(m.PROOFS))
        self.assertFalse(r["flips_true_number"])
        self.assertFalse(r["restorable"])
        self.assertEqual(r["true_number"], "0/4")
        self.assertIsNone(r["price"])

    def test_tree_height_derivation(self):
        self.assertEqual([m.tree_height(n) for n in (1, 2, 3, 4, 5, 8, 9, 1024, 1025)],
                         [0, 1, 2, 2, 3, 3, 4, 10, 11])

    def test_wrong_tree_height_error(self):
        e = entry("sync"); e["declared_tree_height"] = 99
        r = m.validate(register([e] + [entry(p) for p in m.PROOFS[1:]]), now=NOW)
        self.assertTrue(any("tree_height" in x for x in r["errors"]))

    def test_bool_leaf_rejected(self):
        e = entry("sync"); e["leaf_count"] = True
        r = m.validate(register([e] + [entry(p) for p in m.PROOFS[1:]]), now=NOW)
        self.assertTrue(any("leaf_count" in x for x in r["errors"]))

    def test_inclusion_total_exceeds_leaves(self):
        e = entry("sync", leaf=10, total=11, verified=11)
        r = m.validate(register([e] + [entry(p) for p in m.PROOFS[1:]]), now=NOW)
        self.assertTrue(any("exceeds_leaves" in x for x in r["errors"]))

    def test_small_tree_must_full_verify(self):
        # leaf 100 <= 1024 but only 50 sampled -> unready, sync missing
        e = entry("sync", leaf=100, total=50, verified=50)
        reg = register([e] + [entry(p) for p in m.PROOFS[1:]],
                       declared_missing_proofs=["sync"], declared_unready=1)
        r = m.validate(reg, now=NOW)
        self.assertFalse(r["ok"])
        self.assertIn("merkle-sync", r["unready_ids"])
        self.assertEqual(r["missing_proofs"], ["sync"])

    def test_large_tree_sampling_allowed(self):
        entries = [entry(p, leaf=100000, total=200, verified=200) for p in m.PROOFS]
        r = m.validate(register(entries), now=NOW)
        self.assertTrue(r["ok"], r)

    def test_mismatch_never_covers(self):
        e = entry("sync", mismatches=1)
        reg = register([e] + [entry(p) for p in m.PROOFS[1:]],
                       declared_missing_proofs=["sync"], declared_unready=1)
        r = m.validate(reg, now=NOW)
        self.assertIn("merkle-sync", r["unready_ids"])

    def test_mismatches_exceed_verified_error(self):
        e = entry("sync", total=100, verified=10, mismatches=11)
        r = m.validate(register([e] + [entry(p) for p in m.PROOFS[1:]]), now=NOW)
        self.assertTrue(any("mismatches_exceed" in x for x in r["errors"]))

    def test_weak_algorithm_unready(self):
        e = entry("sync", algorithm="md5")
        reg = register([e] + [entry(p) for p in m.PROOFS[1:]],
                       declared_missing_proofs=["sync"], declared_unready=1)
        r = m.validate(reg, now=NOW)
        self.assertIn("merkle-sync", r["unready_ids"])

    def test_unknown_algorithm_error(self):
        e = entry("sync", algorithm="crc32")
        r = m.validate(register([e] + [entry(p) for p in m.PROOFS[1:]]), now=NOW)
        self.assertTrue(any("algorithm_unknown" in x for x in r["errors"]))

    def test_below_min_pct_unready(self):
        entries = [entry(p, leaf=100000, total=100, verified=80) for p in m.PROOFS]
        reg = register(entries, declared_missing_proofs=list(m.PROOFS), declared_unready=4)
        r = m.validate(reg, now=NOW)
        self.assertFalse(r["ok"])
        self.assertEqual(len(r["unready_ids"]), 4)

    def test_exact_min_pct_covers(self):
        entries = [entry(p, leaf=100000, total=100, verified=90) for p in m.PROOFS]
        r = m.validate(register(entries), now=NOW)
        self.assertTrue(r["ok"], r)

    def test_declared_pct_mismatch_error(self):
        e = entry("sync"); e["declared_inclusion_pct"] = 50.0
        r = m.validate(register([e] + [entry(p) for p in m.PROOFS[1:]]), now=NOW)
        self.assertTrue(any("declared_inclusion_pct" in x for x in r["errors"]))

    def test_declared_unverified_mismatch_error(self):
        e = entry("sync"); e["declared_unverified_proofs"] = 7
        r = m.validate(register([e] + [entry(p) for p in m.PROOFS[1:]]), now=NOW)
        self.assertTrue(any("declared_unverified" in x for x in r["errors"]))

    def test_root_equals_package_error(self):
        e = entry("sync"); e["root_hash"] = e["package_hash"]
        r = m.validate(register([e] + [entry(p) for p in m.PROOFS[1:]]), now=NOW)
        self.assertTrue(any("root_equals_package" in x for x in r["errors"]))

    def test_duplicate_root_error(self):
        entries = [entry(p) for p in m.PROOFS]
        entries[1]["root_hash"] = entries[0]["root_hash"]
        r = m.validate(register(entries), now=NOW)
        self.assertTrue(any("root_hash_duplicate" in x for x in r["errors"]))

    def test_duplicate_id_error(self):
        entries = [entry(p) for p in m.PROOFS]
        entries[1]["merkle_id"] = entries[0]["merkle_id"]
        r = m.validate(register(entries), now=NOW)
        self.assertTrue(any("duplicate_merkle_id" in x for x in r["errors"]))

    def test_missing_proof_named(self):
        reg = register([entry(p) for p in m.PROOFS[:3]], declared_missing_proofs=["version"])
        r = m.validate(reg, now=NOW)
        self.assertEqual(r["missing_proofs"], ["version"])
        self.assertFalse(r["ok"])

    def test_empty_register(self):
        reg = register([], declared_missing_proofs=list(m.PROOFS))
        r = m.validate(reg, now=NOW)
        self.assertIn("no_merkle_register", r["warnings"])
        self.assertFalse(r["ok"])

    def test_synthetic_never_counts(self):
        r = m.validate(register(synthetic=True), now=NOW)
        self.assertIn("synthetic_never_counts", r["warnings"])
        self.assertFalse(r["ok"])

    def test_draft_attention(self):
        e = entry("sync", status="draft", note="root not yet sealed")
        reg = register([e] + [entry(p) for p in m.PROOFS[1:]],
                       declared_missing_proofs=["sync"], declared_attention=1)
        r = m.validate(reg, now=NOW)
        self.assertIn("merkle-sync", r["attention_ids"])

    def test_draft_without_note_error(self):
        e = entry("sync", status="invalid", note=None)
        reg = register([e] + [entry(p) for p in m.PROOFS[1:]],
                       declared_missing_proofs=["sync"], declared_attention=1)
        r = m.validate(reg, now=NOW)
        self.assertTrue(any("note_required" in x for x in r["errors"]))

    def test_sealed_with_note_error(self):
        e = entry("sync", note="sneaky")
        r = m.validate(register([e] + [entry(p) for p in m.PROOFS[1:]]), now=NOW)
        self.assertTrue(any("sealed_must_not_carry_note" in x for x in r["errors"]))

    def test_stale_age_unready(self):
        e = entry("sync", age_hours=100)
        reg = register([e] + [entry(p) for p in m.PROOFS[1:]],
                       declared_missing_proofs=["sync"], declared_unready=1)
        r = m.validate(reg, now=NOW)
        self.assertIn("merkle-sync", r["unready_ids"])

    def test_age_exact_max_covers(self):
        entries = [entry(p, age_hours=72) for p in m.PROOFS]
        r = m.validate(register(entries), now=NOW)
        self.assertTrue(r["ok"], r)

    def test_age_mismatch_error(self):
        e = entry("sync"); e["declared_age_hours"] = 999
        r = m.validate(register([e] + [entry(p) for p in m.PROOFS[1:]]), now=NOW)
        self.assertTrue(any("declared_age_hours" in x for x in r["errors"]))

    def test_rooted_after_checked_error(self):
        e = entry("sync", age_hours=-1)
        r = m.validate(register([e] + [entry(p) for p in m.PROOFS[1:]]), now=NOW)
        self.assertTrue(any("rooted_at_after" in x for x in r["errors"]))

    def test_min_pct_too_loose_error(self):
        r = m.validate(register(min_inclusion_pct=50), now=NOW)
        self.assertTrue(any("min_inclusion_pct" in x for x in r["errors"]))

    def test_full_verify_range_error(self):
        r = m.validate(register(full_verify_max_leaves=8), now=NOW)
        self.assertTrue(any("full_verify_max_leaves" in x for x in r["errors"]))

    def test_price_must_be_null(self):
        r = m.validate(register(price=10), now=NOW)
        self.assertTrue(any("price" in x for x in r["errors"]))

    def test_hash_tamper_error(self):
        reg = register(); reg["declared_total"] = 99
        r = m.validate(reg, now=NOW)
        self.assertTrue(any("merkle_hash" in x or "declared_total" in x for x in r["errors"]))

    def test_credential_field_rejected_no_echo(self):
        reg = register(); reg["entries"][0]["merkle_key"] = "should-not-echo"
        refresh(reg)
        r = m.validate(reg, now=NOW)
        self.assertTrue(any("credential_fields_rejected" in x for x in r["errors"]))
        self.assertNotIn("should-not-echo", json.dumps(r))

    def test_same_seat_error(self):
        r = m.validate(register(verified_by="deeprhys-chair"), now=NOW)
        self.assertTrue(any("same_seat" in x for x in r["errors"]))

    def test_public_claim_blocked_when_missing(self):
        reg = register([entry(p) for p in m.PROOFS[:3]],
                       declared_missing_proofs=["version"], public_claim=True)
        r = m.validate(reg, now=NOW)
        self.assertTrue(any("public_claim" in x for x in r["errors"]))

    def test_public_claim_allowed_when_full(self):
        r = m.validate(register(public_claim=True), now=NOW)
        self.assertTrue(r["ok"], r)

    def test_no_network_or_delete_in_source(self):
        src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)),
                                "backup_merkle_check.py"), encoding="utf-8").read()
        for banned in ("urllib", "requests", "socket", "subprocess", "os.remove", "shutil"):
            self.assertNotIn(banned, src)

    def test_cli_dry_run(self):
        proc = subprocess.run([sys.executable, "-B",
                               os.path.join(os.path.dirname(os.path.abspath(__file__)),
                                            "backup_merkle_check.py")],
                              capture_output=True, text=True)
        self.assertEqual(proc.returncode, 1)
        out = json.loads(proc.stdout)
        self.assertEqual(out["warning"], "no_merkle_register")
        self.assertFalse(out["restorable"])
        self.assertFalse(out["flips_true_number"])

    def test_cli_unreadable(self):
        proc = subprocess.run([sys.executable, "-B",
                               os.path.join(os.path.dirname(os.path.abspath(__file__)),
                                            "backup_merkle_check.py"), "/nonexistent/x.json"],
                              capture_output=True, text=True)
        self.assertEqual(proc.returncode, 2)


if __name__ == "__main__":
    unittest.main()
