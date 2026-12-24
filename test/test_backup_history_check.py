import copy, hashlib, unittest
from datetime import datetime, timedelta, timezone

import backup_history_check as bhc

CST = timezone(timedelta(hours=8))
AS_OF = datetime(2026, 12, 24, 21, 0, tzinfo=CST)


def sha(text):
    return hashlib.sha256(text.encode()).hexdigest()


def entry(seq, day, statuses, prev_hash):
    e = {"seq": seq,
         "recorded_at": f"2026-12-{day:02d}T20:00:00+08:00",
         "verdict_id": f"backup-verdict-2026-12-{day:02d}-night{seq}",
         "verdict_sha256": sha(f"verdict-{seq}"),
         "statuses": dict(zip(bhc.PROOFS, statuses)),
         "prev_entry_hash": prev_hash}
    e["entry_hash"] = bhc.entry_hash(e)
    return e


def build(specs):
    entries, prev = [], None
    for i, (day, statuses) in enumerate(specs, 1):
        e = entry(i, day, statuses, prev)
        entries.append(e)
        prev = e["entry_hash"]
    rec = {"history_version": 1, "kind": bhc.HISTORY_KIND,
           "history_id": "backup-history-2026-12-24-night1",
           "compiled_at": "2026-12-24T20:45:00+08:00",
           "compiler": "sentinel", "entries": entries,
           "public_claim": False, "synthetic": False}
    return rehash(rec)


def rehash(rec):
    entries = rec["entries"]
    rec["declared_entry_count"] = len(entries)
    rec["declared_first_at"] = entries[0]["recorded_at"] if entries else None
    rec["declared_last_at"] = entries[-1]["recorded_at"] if entries else None
    # 派生数由被测件口径复算：缺口>30天、pass倒退
    from datetime import datetime as _dt
    gaps = regressions = 0
    for a, b in zip(entries, entries[1:]):
        da = _dt.fromisoformat(a["recorded_at"])
        db = _dt.fromisoformat(b["recorded_at"])
        if (db - da).days > 30:
            gaps += 1
        for p in bhc.PROOFS:
            if a["statuses"].get(p) == "pass" and \
                    b["statuses"].get(p) in ("not_pass", "blocked"):
                regressions += 1
    rec["declared_gap_count"] = gaps
    rec["declared_regression_count"] = regressions
    rec["history_hash"] = bhc.history_hash(rec)
    return rec


def valid():
    return build([(10, ["not_pass"] * 4),
                  (17, ["pass", "not_pass", "blocked", "not_pass"]),
                  (24, ["pass", "pass", "blocked", "not_pass"])])


class HistoryCheckTest(unittest.TestCase):
    def check(self, rec, **kw):
        return bhc.check(rec, as_of=AS_OF, **kw)

    def test_valid_continuous(self):
        r = self.check(valid())
        self.assertTrue(r["ok"], r["issues"])
        self.assertEqual(r["verdict"], "continuous")
        self.assertFalse(r["flips_true_number"])
        self.assertFalse(r["restorable"])
        self.assertIsNone(r["price"])
        self.assertEqual(r["true_number"], "0/4")

    def test_empty_no_history(self):
        r = self.check(None)
        self.assertEqual(r["verdict"], "no_history")
        self.assertFalse(r["ok"])

    def test_synthetic_never_counts(self):
        rec = valid(); rec["synthetic"] = True; rehash(rec)
        r = self.check(rec)
        self.assertEqual(r["verdict"], "synthetic")
        self.assertFalse(r["ok"])

    def test_deleted_entry_breaks_chain_and_seq(self):
        rec = valid(); del rec["entries"][1]; rehash(rec)
        r = self.check(rec)
        self.assertFalse(r["ok"])
        self.assertTrue(any("seq" in i or "哈希链" in i
                            for i in r["issues"]))

    def test_reordered_entries_rejected(self):
        rec = valid()
        rec["entries"] = [rec["entries"][1], rec["entries"][0],
                          rec["entries"][2]]
        rehash(rec)
        self.assertFalse(self.check(rec)["ok"])

    def test_tampered_old_entry_breaks_hash(self):
        rec = valid()
        rec["entries"][0]["statuses"]["sync_handler_enable"] = "pass"
        rehash(rec)
        r = self.check(rec)
        self.assertFalse(r["ok"])
        self.assertTrue(any("entry_hash" in i for i in r["issues"]))

    def test_backdated_entry_rejected(self):
        rec = build([(17, ["not_pass"] * 4), (10, ["not_pass"] * 4),
                     (24, ["not_pass"] * 4)])
        r = self.check(rec)
        self.assertFalse(r["ok"])
        self.assertTrue(any("递增" in i for i in r["issues"]))

    def test_duplicate_verdict_rejected(self):
        rec = valid()
        rec["entries"][2]["verdict_id"] = rec["entries"][1]["verdict_id"]
        rec["entries"][2]["entry_hash"] = bhc.entry_hash(rec["entries"][2])
        rehash(rec)
        r = self.check(rec)
        self.assertFalse(r["ok"])
        self.assertTrue(any("一判两记" in i for i in r["issues"]))

    def test_gap_named_not_continuous(self):
        rec = build([(1, ["not_pass"] * 4)])
        rec["entries"][0]["recorded_at"] = "2026-10-01T20:00:00+08:00"
        rec["entries"][0]["verdict_id"] = "backup-verdict-2026-10-01-night1"
        rec["entries"][0]["entry_hash"] = bhc.entry_hash(rec["entries"][0])
        e2 = entry(2, 24, ["not_pass"] * 4, rec["entries"][0]["entry_hash"])
        rec["entries"].append(e2)
        rehash(rec)
        r = self.check(rec)
        self.assertFalse(r["ok"])
        self.assertEqual(r["verdict"], "history_gaps")
        self.assertEqual(r["derived_gap_count"], 1)

    def test_hidden_gap_declared_mismatch(self):
        rec = valid(); rec["declared_gap_count"] = 5
        rec["history_hash"] = bhc.history_hash(rec)
        self.assertFalse(self.check(rec)["ok"])

    def test_regression_counted_not_erased(self):
        rec = build([(10, ["pass", "not_pass", "not_pass", "not_pass"]),
                     (24, ["blocked", "not_pass", "not_pass", "not_pass"])])
        r = self.check(rec)
        self.assertTrue(r["ok"], r["issues"])
        self.assertEqual(r["derived_regression_count"], 1)
        self.assertEqual(r["regressions"][0]["proof"],
                         "sync_handler_enable")
        rec["declared_regression_count"] = 0
        rec["history_hash"] = bhc.history_hash(rec)
        self.assertFalse(self.check(rec)["ok"])

    def test_stale_latest_named(self):
        rec = build([(1, ["not_pass"] * 4)])
        r = bhc.check(rec, as_of=datetime(2027, 2, 1, tzinfo=CST))
        self.assertEqual(r["verdict"], "stale_history")
        self.assertFalse(r["ok"])

    def test_public_claim_only_all_pass_no_gap(self):
        rec = valid(); rec["public_claim"] = True; rehash(rec)
        self.assertFalse(self.check(rec)["ok"])
        rec2 = build([(24, ["pass"] * 4)])
        rec2["public_claim"] = True; rehash(rec2)
        r = self.check(rec2)
        self.assertTrue(r["ok"], r["issues"])
        self.assertFalse(r["flips_true_number"])

    def test_missing_proof_status_rejected(self):
        rec = valid()
        del rec["entries"][0]["statuses"]["keep2_delete"]
        rec["entries"][0]["entry_hash"] = bhc.entry_hash(rec["entries"][0])
        rehash(rec)
        self.assertFalse(self.check(rec)["ok"])

    def test_credential_field_rejected_no_echo(self):
        rec = valid(); rec["entries"][0]["api_key"] = "sk-should-not-echo"
        rehash(rec)
        r = self.check(rec)
        self.assertFalse(r["ok"])
        self.assertNotIn("sk-should-not-echo", str(r["issues"]))

    def test_ledger_cross_check_drift(self):
        rec = valid()
        ledger = {"declared_current": dict(rec["entries"][-1]["statuses"])}
        self.assertTrue(self.check(rec, ledger=ledger)["ok"])
        ledger["declared_current"]["keep2_delete"] = "pass"
        r = self.check(rec, ledger=ledger)
        self.assertFalse(r["ok"])
        self.assertTrue(any("漂移" in i for i in r["issues"]))

    def test_future_compiled_rejected(self):
        rec = valid()
        rec["compiled_at"] = "2026-12-25T20:45:00+08:00"
        rec["history_id"] = "backup-history-2026-12-25-night1"
        rehash(rec)
        self.assertFalse(self.check(rec)["ok"])

    def test_history_hash_tamper_rejected(self):
        rec = valid(); rec["compiler"] = "liudi-seat"
        r = self.check(rec)
        self.assertFalse(r["ok"])
        self.assertTrue(any("history_hash" in i for i in r["issues"]))


if __name__ == "__main__":
    unittest.main()
