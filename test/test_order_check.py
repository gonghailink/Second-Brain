#!/usr/bin/env python3
"""Tests for order_check. Local only, synthetic fixtures."""
import copy
import hashlib
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from order_check import validate  # noqa: E402

SHA = "a" * 64
TEXT = "开工令: 六弟隔离出题十题, 合成明标, 不接触答题评分方."


def good_order():
    return {
        "set_id": "junshi-blind-v2", "status": "ORDER_ISSUED",
        "order_id": "junshi-blind-v2-order-1", "supersedes": None,
        "ready_verdict": "READY_TO_AUTHOR",
        "ready_judged_at": "2026-12-24T17:35:00+08:00",
        "roles_sha256": SHA, "roles_bytes": 1939,
        "scope": "authoring_only",
        "order_text": TEXT,
        "order_text_sha256": hashlib.sha256(
            TEXT.encode("utf-8")).hexdigest(),
        "order": {"issued_by": "deeprhys-chair",
                  "recipient": "liudi-seat",
                  "issued_at": "2026-12-24T17:40:00+08:00"},
        "recipient_ack": None,
        "price": None, "true_number": "0/31",
        "void": {"voided": False, "void_reason": None}}


def good_judgement():
    return {"verdict": "READY_TO_AUTHOR",
            "judged_at": "2026-12-24T17:35:00+08:00",
            "roles_sha256": SHA, "roles_bytes": 1939}


class OrderCheckTest(unittest.TestCase):
    def test_good_valid_order_no_ack_not_assumed(self):
        r = validate(good_order(), good_judgement(), SHA, 1939)
        self.assertEqual(r["status"], "VALID_ORDER")
        self.assertTrue(r["order_valid"])
        self.assertFalse(r["ack_registered"])
        self.assertFalse(r["lights"])
        self.assertFalse(r["issued_by_this_tool"])

    def test_current_state_no_order_hold(self):
        self.assertFalse((HERE.parent / "AUTHORING-ORDER.json").exists())
        r = validate(None)
        self.assertEqual(r["status"], "HOLD_NOT_ORDERED")
        self.assertEqual(r["missing_count"], 3)
        self.assertFalse(r["order_valid"])

    def test_half_registered_hold_missing(self):
        o = good_order()
        o["order_text"] = None
        o["order"]["issued_at"] = None
        r = validate(o, good_judgement(), SHA, 1939)
        self.assertEqual(r["status"], "HOLD_MISSING_GATES")
        self.assertGreaterEqual(r["missing_count"], 2)

    def test_proxy_issuer_and_wrong_recipient(self):
        for who in ("liudi-seat", "junshi-pipeline", "sentinel"):
            o = good_order(); o["order"]["issued_by"] = who
            self.assertEqual(validate(o)["status"], "INVALID", who)
        for who in ("junshi-pipeline", "deeprhys-chair", "sentinel"):
            o = good_order(); o["order"]["recipient"] = who
            self.assertEqual(validate(o)["status"], "INVALID", who)

    def test_order_before_or_merged_with_judgement(self):
        o = good_order()
        o["order"]["issued_at"] = "2026-12-24T17:34:00+08:00"
        self.assertEqual(validate(o, good_judgement())["status"],
                         "INVALID")
        o = good_order()
        o["order"]["issued_at"] = "2026-12-24T17:35:00+08:00"
        self.assertEqual(validate(o, good_judgement())["status"],
                         "INVALID")
        o = good_order(); o["ready_verdict"] = "NOT_REGISTERED"
        self.assertEqual(validate(o)["status"], "INVALID")
        j = good_judgement(); j["verdict"] = "INVALID"
        self.assertEqual(validate(good_order(), j)["status"], "INVALID")

    def test_text_hash_recompute_and_drift(self):
        o = good_order(); o["order_text"] = TEXT + "改"
        self.assertEqual(validate(o)["status"], "INVALID")
        o = good_order(); o["order_text_sha256"] = "b" * 64
        self.assertEqual(validate(o)["status"], "INVALID")
        o = good_order(); o["order_text"] = "开工"
        o["order_text_sha256"] = hashlib.sha256(
            "开工".encode("utf-8")).hexdigest()
        self.assertEqual(validate(o)["status"], "INVALID")

    def test_scope_and_entailment(self):
        o = good_order(); o["scope"] = "authoring_and_seal"
        self.assertEqual(validate(o)["status"], "INVALID")
        for flag in ("authored", "sealed", "dispatched", "lights"):
            o = good_order(); o[flag] = True
            self.assertEqual(validate(o)["status"], "INVALID", flag)

    def test_reference_drift_three_way(self):
        self.assertEqual(
            validate(good_order(), good_judgement(), "c" * 64, 1939)
            ["status"], "INVALID")
        self.assertEqual(
            validate(good_order(), good_judgement(), SHA, 2000)
            ["status"], "INVALID")
        j = good_judgement(); j["roles_bytes"] = 2000
        self.assertEqual(validate(good_order(), j, SHA, 1939)["status"],
                         "INVALID")
        j = good_judgement()
        j["judged_at"] = "2026-12-24T17:36:00+08:00"
        self.assertEqual(validate(good_order(), j)["status"], "INVALID")

    def test_order_id_single_live(self):
        o = good_order(); o["order_id"] = "order-1"
        self.assertEqual(validate(o)["status"], "INVALID")
        r = validate(good_order(),
                     other_order_ids=["junshi-blind-v2-order-1"])
        self.assertEqual(r["status"], "INVALID")
        o = good_order(); o["supersedes"] = o["order_id"]
        self.assertEqual(validate(o)["status"], "INVALID")

    def test_ack_validated_never_assumed(self):
        o = good_order()
        o["recipient_ack"] = {"acked_by": "liudi-seat",
                              "acked_at": "2026-12-24T17:41:00+08:00"}
        r = validate(o, good_judgement(), SHA, 1939)
        self.assertEqual(r["status"], "VALID_ORDER")
        self.assertTrue(r["ack_registered"])
        o["recipient_ack"]["acked_by"] = "deeprhys-chair"
        self.assertEqual(validate(o)["status"], "INVALID")
        o = good_order()
        o["recipient_ack"] = {"acked_by": "liudi-seat",
                              "acked_at": "2026-12-24T17:39:00+08:00"}
        self.assertEqual(validate(o)["status"], "INVALID")

    def test_template_void_price_secret_no_echo(self):
        o = good_order(); o["_template"] = True
        self.assertEqual(validate(o)["status"], "INVALID")
        o = good_order(); o["void"]["voided"] = True
        self.assertEqual(validate(o)["status"], "INVALID")
        o = good_order(); o["price"] = 10
        self.assertEqual(validate(o)["status"], "INVALID")
        o = good_order(); o["api_key"] = "SYNTHETIC-SECRET-VALUE"
        r = validate(o)
        self.assertEqual(r["status"], "INVALID")
        self.assertNotIn("SYNTHETIC-SECRET-VALUE", json.dumps(r))

    def test_naive_times_rejected(self):
        o = good_order()
        o["order"]["issued_at"] = "2026-12-24T17:40:00"
        self.assertEqual(validate(o)["status"], "INVALID")
        o = good_order(); o["ready_judged_at"] = "2026-12-24T17:35:00"
        self.assertEqual(validate(o)["status"], "INVALID")

    def test_cli_hold_and_read_error_no_write(self):
        with tempfile.TemporaryDirectory() as d:
            missing = str(Path(d) / "AUTHORING-ORDER.json")
            p = subprocess.run(
                [sys.executable, str(HERE / "order_check.py"),
                 "--order", missing, "--roles", str(Path(d) / "ROLES.json")],
                capture_output=True, text=True)
            self.assertEqual(p.returncode, 1)
            self.assertIn("HOLD_NOT_ORDERED", p.stdout)
            self.assertFalse(Path(missing).exists())
            bad = Path(d) / "bad.json"; bad.write_text("{not json")
            p = subprocess.run(
                [sys.executable, str(HERE / "order_check.py"),
                 "--order", str(bad)],
                capture_output=True, text=True)
            self.assertEqual(p.returncode, 2)
            good = Path(d) / "order.json"
            good.write_text(json.dumps(good_order(), ensure_ascii=False))
            before = good.read_bytes()
            p = subprocess.run(
                [sys.executable, str(HERE / "order_check.py"),
                 "--order", str(good),
                 "--roles", str(Path(d) / "ROLES.json")],
                capture_output=True, text=True)
            self.assertEqual(p.returncode, 0, p.stdout)
            self.assertIn("VALID_ORDER", p.stdout)
            self.assertEqual(good.read_bytes(), before)


if __name__ == "__main__":
    unittest.main()
