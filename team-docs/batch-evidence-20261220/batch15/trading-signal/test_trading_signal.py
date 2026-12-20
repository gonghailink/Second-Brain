#!/usr/bin/env python3
import os
import sys
import tempfile
import unittest
from datetime import datetime, timedelta, timezone

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from trading_signal import ShadowSignalStore, SignalRejected, validate_signal

NOW = datetime(2026, 12, 20, 12, 0, tzinfo=timezone.utc)


def sig(**kw):
    base = {"signal_id": "SIG-1", "ts": NOW.isoformat(), "data_ts": NOW.isoformat(),
            "symbol": "example", "side": "long", "entry": 100, "qty": 2,
            "confidence": 0.7, "source": "guanshi", "reason": "判定过",
            "verdict": "pass", "mode": "shadow"}
    base.update(kw)
    return base


class TestTradingSignal(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp()
        self.store = ShadowSignalStore(os.path.join(self.tmp, "signals.jsonl"))

    def test_accept_and_close_long_pnl(self):
        self.assertEqual(self.store.ingest(sig(), now=NOW)["status"], "accepted")
        r = self.store.close("SIG-1", 102, fees=0.1)
        self.assertEqual(r["pnl"], 3.9)  # (102-100)*2-0.1

    def test_short_pnl(self):
        self.store.ingest(sig(side="short"), now=NOW)
        self.assertEqual(self.store.close("SIG-1", 97, fees=0)["pnl"], 6.0)

    def test_real_order_rejected(self):
        with self.assertRaises(SignalRejected):
            self.store.ingest(sig(mode="live"), now=NOW)
        with self.assertRaises(SignalRejected):
            self.store.ingest(sig(real_order=True), now=NOW)

    def test_stale_and_future_rejected(self):
        old = (NOW - timedelta(seconds=901)).isoformat()
        with self.assertRaises(SignalRejected):
            self.store.ingest(sig(data_ts=old), now=NOW)
        future = (NOW + timedelta(hours=1)).isoformat()
        with self.assertRaises(SignalRejected):
            self.store.ingest(sig(data_ts=future), now=NOW)

    def test_verdict_and_source_gate(self):
        for bad in ({"verdict": "hold"}, {"verdict": "reject"},
                    {"source": ""}, {"reason": " "}, {"side": "buy"},
                    {"entry": 0}, {"qty": -1}, {"confidence": 1.5}):
            with self.assertRaises(SignalRejected, msg=str(bad)):
                validate_signal(sig(**bad), now=NOW)

    def test_idempotent_ingest_and_close(self):
        self.store.ingest(sig(), now=NOW)
        self.assertEqual(self.store.ingest(sig(), now=NOW)["status"], "duplicate")
        self.store.close("SIG-1", 101)
        again = self.store.close("SIG-1", 999)
        self.assertEqual(again["status"], "duplicate")
        self.assertEqual(again["pnl"], 2.0)

    def test_unknown_close_and_persistence(self):
        with self.assertRaises(SignalRejected):
            self.store.close("NOPE", 1)
        self.store.ingest(sig(), now=NOW)
        self.store.ingest(sig(signal_id="SIG-2"), now=NOW)
        self.store.close("SIG-1", 101, fees=0.5)
        reopened = ShadowSignalStore(self.store.path)
        self.assertEqual(reopened.summary(),
                         {"signals": 2, "open": 1, "closed": 1,
                          "total_pnl": 1.5, "wins": 1})

    def test_ledger_csv_compatible(self):
        self.store.ingest(sig(), now=NOW)
        self.store.close("SIG-1", 102, fees=0.1)
        csv_text = self.store.ledger_csv()
        self.assertIn("ts,signal_id,symbol,side,entry,exit,qty,fees,pnl,reason,source",
                      csv_text)
        self.assertIn("SIG-1,EXAMPLE,long,100.0,102.0,2.0,0.1,3.9", csv_text)


if __name__ == "__main__":
    unittest.main(verbosity=2)
