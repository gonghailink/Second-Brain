import copy
import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import audit_live as al  # noqa: E402

bf, st = al.bf, al.st


class TestAuditLive(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.seed = st.load_json(al.SEED_PATH)
        cls.evidence = al.scan_evidence()
        cls.candidate = al.promote(cls.seed, cls.evidence)

    def test_seed_audit_reproduces_25_gaps(self):
        audit = bf.audit_table(self.seed)
        self.assertEqual(audit["verdict"], "不过")
        self.assertEqual(audit["gap_count"], 25)
        self.assertEqual(audit["occupancy"], "6/7")

    def test_evidence_six_of_six_on_disk(self):
        self.assertEqual(len(self.evidence), 6)
        for gid, ev in self.evidence.items():
            self.assertTrue(ev["found"], gid)
            self.assertGreater(ev["bytes"], 0, gid)
            self.assertLessEqual(ev["earliest_mtime"], ev["latest_mtime"], gid)

    def test_candidate_audit_passes_at_snapshot(self):
        audit = bf.audit_table(self.candidate, at=self.candidate["updated_at"])
        self.assertEqual(audit["verdict"], "过", audit["gaps"])
        self.assertEqual(audit["gap_count"], 0)
        self.assertEqual(audit["occupancy"], "7/7")

    def test_refill_decision_silent_full_seven(self):
        self.assertEqual(st.refill_decision(self.candidate), ("silent", []))

    def test_reconcile_seed_deliveries(self):
        rec = bf.reconcile_deliveries(
            self.candidate, [{"generation_id": g} for g in al.EVIDENCE])
        self.assertEqual(rec["verdict"], "过")
        self.assertEqual(rec["unbackfilled"], [])

    def test_proxy_started_at_labelled_not_faked(self):
        notes = [e for e in self.candidate["events"] if e["kind"] == "audit_note"]
        self.assertEqual(len(notes), 12)
        sources = {e["started_at_source"] for e in notes}
        self.assertIn("artifact_earliest_mtime_proxy", sources)
        self.assertIn("predecessor_delivery_same_round_refill", sources)

    def test_s7_audit_line_dispatch_time_first_hand(self):
        s7 = next(s for s in self.candidate["slots"] if s["slot"] == "S7")
        self.assertEqual(s7["generation_id"], "slot-audit-live")
        self.assertEqual(s7["started_at"], al.AUDIT_DISPATCH_AT)

    def test_missing_evidence_refuses_promotion(self):
        broken = copy.deepcopy(self.evidence)
        broken["eco-service165"] = {"path": "batch227/eco-service165", "found": False}
        with self.assertRaises(ValueError):
            al.promote(self.seed, broken)

    def test_stale_candidate_fails_live_audit(self):
        audit = bf.audit_table(self.candidate, at="2026-12-20T18:44:00+08:00")
        self.assertEqual(audit["verdict"], "不过")
        self.assertTrue(any(g["kind"] == "table_stale" for g in audit["gaps"]))

    def test_seed_file_not_overwritten(self):
        before = al.sha256_file(al.SEED_PATH)
        al.promote(self.seed, self.evidence)
        self.assertEqual(al.sha256_file(al.SEED_PATH), before)


if __name__ == "__main__":
    unittest.main(verbosity=2)
