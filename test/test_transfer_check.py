import copy
import unittest

from transfer_check import check_transfers

H1 = "a" * 64
H2 = "b" * 64


def transfer(**over):
    t = {"transfer_id": "semantic-transfer-1",
         "artifact_kind": "sealed_package",
         "artifact_hash": H1, "artifact_bytes": 4096,
         "from_seat": "liudi-seat", "to_seat": "sentinel",
         "purpose": "seal custody for blind scoring",
         "contents_exposed": False, "seal_intact": True,
         "sent_at": "2026-12-24T10:00:00+08:00",
         "status": "acknowledged",
         "acknowledged_at": "2026-12-24T10:05:00+08:00",
         "received_hash": H1}
    t.update(over)
    return t


def record(transfers, **over):
    r = {"item": "semantic_contrast100", "price": None,
         "transfers": transfers}
    r.update(over)
    return r


class TransferCheckTest(unittest.TestCase):
    def test_valid_single(self):
        r = check_transfers(record([transfer()],
                            declared_transfer_count=1,
                            declared_acknowledged_count=1))
        self.assertEqual(r["verdict"], "transfers_valid")
        self.assertFalse(r["flips_true_number"])
        self.assertEqual(r["true_number"], "0/68")

    def test_no_record_honest(self):
        self.assertEqual(check_transfers(None)["verdict"],
                         "no_transfer")
        self.assertEqual(check_transfers(record([]))["verdict"],
                         "no_transfer")

    def test_synthetic_never_counts(self):
        r = check_transfers(record([transfer()], synthetic=True))
        self.assertEqual(r["verdict"], "synthetic_not_counted")

    def test_chain_continuous_valid(self):
        t2 = transfer(transfer_id="semantic-transfer-2",
                      artifact_kind="evidence_bundle",
                      from_seat="sentinel", to_seat="deeprhys-chair",
                      sent_at="2026-12-24T11:00:00+08:00",
                      acknowledged_at="2026-12-24T11:01:00+08:00")
        del t2["seal_intact"]
        r = check_transfers(record([transfer(), t2]))
        self.assertEqual(r["verdict"], "transfers_valid")
        self.assertEqual(r["artifacts"], 1)

    def test_chain_gap_invalid(self):
        t2 = transfer(transfer_id="semantic-transfer-2",
                      artifact_kind="evidence_bundle",
                      from_seat="deeprhys-chair", to_seat="sentinel",
                      sent_at="2026-12-24T11:00:00+08:00",
                      acknowledged_at="2026-12-24T11:01:00+08:00")
        r = check_transfers(record([transfer(), t2]))
        self.assertEqual(r["verdict"], "invalid")
        self.assertTrue(any("chain gap" in e for e in r["errors"]))

    def test_bytes_change_same_hash_invalid(self):
        t2 = transfer(transfer_id="semantic-transfer-2",
                      artifact_kind="evidence_bundle",
                      artifact_bytes=4097,
                      from_seat="sentinel", to_seat="deeprhys-chair",
                      sent_at="2026-12-24T11:00:00+08:00",
                      acknowledged_at="2026-12-24T11:01:00+08:00")
        r = check_transfers(record([transfer(), t2]))
        self.assertEqual(r["verdict"], "invalid")

    def test_readback_mismatch_invalid(self):
        r = check_transfers(record([transfer(received_hash=H2)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_pending_not_valid(self):
        t = transfer(status="pending")
        del t["acknowledged_at"], t["received_hash"]
        r = check_transfers(record([t]))
        self.assertEqual(r["verdict"], "transfer_pending")
        self.assertEqual(r["pending"], ["semantic-transfer-1"])

    def test_pending_with_ack_invalid(self):
        r = check_transfers(record([transfer(status="pending")]))
        self.assertEqual(r["verdict"], "invalid")

    def test_pinned_routing(self):
        r = check_transfers(record([transfer(to_seat="deeprhys-chair")]))
        self.assertEqual(r["verdict"], "invalid")
        blind = transfer(artifact_kind="blind_responses",
                         from_seat="sentinel", to_seat="liudi-seat")
        self.assertEqual(check_transfers(record([blind]))["verdict"],
                         "invalid")
        scores = transfer(artifact_kind="scores",
                          from_seat="sentinel", to_seat="55b-backup")
        del scores["seal_intact"]
        self.assertEqual(check_transfers(record([scores]))["verdict"],
                         "invalid")

    def test_seal_and_exposure(self):
        self.assertEqual(check_transfers(
            record([transfer(seal_intact=False)]))["verdict"],
            "invalid")
        self.assertEqual(check_transfers(
            record([transfer(contents_exposed=True)]))["verdict"],
            "invalid")
        t = transfer()
        del t["contents_exposed"]
        self.assertEqual(check_transfers(record([t]))["verdict"],
                         "invalid")

    def test_duplicate_id_and_replay(self):
        r = check_transfers(record([transfer(), transfer()]))
        self.assertEqual(r["verdict"], "invalid")

    def test_declared_counts_and_future(self):
        r = check_transfers(record([transfer()],
                                   declared_transfer_count=2))
        self.assertEqual(r["verdict"], "invalid")
        r = check_transfers(record([transfer()]),
                            as_of="2026-12-24T09:00:00+08:00")
        self.assertEqual(r["verdict"], "invalid")

    def test_forbidden_and_price(self):
        t = transfer()
        t["seal_key"] = "x"
        r = check_transfers(record([t]))
        self.assertEqual(r["verdict"], "invalid")
        self.assertFalse(any("x" == e for e in r["errors"]))
        r = check_transfers(record([transfer()], price=9))
        self.assertEqual(r["verdict"], "invalid")


if __name__ == "__main__":
    unittest.main()
