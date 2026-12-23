#!/usr/bin/env python3
"""v7 心跳对齐口径样机测试（batch1752）。"""
import json
import sys
import tempfile
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import comms_format_guard as base
import comms_format_guard_v7 as v7

BJ = timezone(timedelta(hours=8))
NOW = datetime(2026, 12, 21, 0, 30, tzinfo=BJ)


def hb(**kw):
    d = {"id": "LIUDI20261221001", "from_member": "liudi", "to": "commander",
         "title": "心跳：六弟在跑 夜线继续",
         "body": "指挥官，自动心跳：六弟在跑，夜线继续互相敲，不吵掌舵人。",
         "ts_bj": "2026-12-21T00:07:37+08:00", "switch_word": "心跳",
         "ledger_hint": "heartbeat", "evidence": "auto"}
    d.update(kw)
    return d


def sub(**kw):
    d = {"id": "LIUDI202612210002", "from_member": "liudi", "to": "commander",
         "title": "回执：三件实物与测试数齐备请验收",
         "body": "三件实物路径字节测试数长锚亲自实物件数头像无内容分钟逐项列明如下请查收。",
         "ts_bj": "2026-12-21T00:20:00+08:00", "switch_word": "回执",
         "reply_to": "CMD202612200111", "ledger_hint": "asset",
         "evidence": "batch1752 test"}
    d.update(kw)
    return d


class TestV7(unittest.TestCase):
    def test_real_heartbeat_shape_passes_with_alignment(self):
        r = v7.validate_aligned(hb(), now=NOW)
        self.assertEqual(r["verdict"], "pass_with_alignment")
        self.assertEqual(r["errors"], [])
        self.assertEqual(r["canonical_id"], "LIUDI202612210001")
        self.assertEqual(r["canonical_hint"], "heartbeat")
        self.assertTrue(any("seq_width_3" in n for n in r["alignment_notes"]))
        self.assertTrue(any("reply_to" in n for n in r["alignment_notes"]))
        raw = base.validate(hb(), ledger=None, check_overwrite=False, now=NOW)
        self.assertIn("BAD_ID_FORMAT", raw)
        self.assertIn("BAD_LEDGER_HINT", raw)
        self.assertIn("MISSING_REPLY_TO", raw)

    def test_canonical_heartbeat_no_width_note(self):
        r = v7.validate_aligned(hb(id="LIUDI202612210007"), now=NOW)
        self.assertEqual(r["verdict"], "pass_with_alignment")
        self.assertFalse(any("seq_width" in n for n in r["alignment_notes"]))

    def test_heartbeat_missing_hint_canonical(self):
        d = hb()
        del d["ledger_hint"]
        r = v7.validate_aligned(d, now=NOW)
        self.assertNotEqual(r["verdict"], "blocked")
        self.assertEqual(r["canonical_hint"], "heartbeat")

    def test_heartbeat_carries_substance_still_blocked(self):
        r = v7.validate_aligned(hb(body="心跳：三件已销账闭环生效。"), now=NOW)
        self.assertEqual(r["verdict"], "blocked")
        self.assertIn("HEARTBEAT_CARRIES_SUBSTANCE", r["errors"])

    def test_heartbeat_from_mismatch_blocked(self):
        r = v7.validate_aligned(hb(from_member="commander"), now=NOW)
        self.assertIn("FROM_PREFIX_MISMATCH", r["errors"])

    def test_heartbeat_ts_date_mismatch_blocked(self):
        r = v7.validate_aligned(hb(ts_bj="2026-12-20T23:07:37+08:00"), now=NOW)
        self.assertIn("ID_DATE_TS_MISMATCH", r["errors"])

    def test_substance_strict_unchanged(self):
        self.assertEqual(v7.validate_aligned(sub(), now=NOW)["verdict"], "pass")
        r = v7.validate_aligned(sub(id="LIUDI20261221002"), now=NOW)
        self.assertEqual(r["verdict"], "blocked")
        self.assertIn("BAD_ID_FORMAT", r["errors"])
        d = sub()
        del d["reply_to"]
        self.assertIn("MISSING_REPLY_TO",
                      v7.validate_aligned(d, now=NOW)["errors"])

    def test_substance_heartbeat_hint_named_block(self):
        r = v7.validate_aligned(sub(ledger_hint="heartbeat"), now=NOW)
        self.assertEqual(r["verdict"], "blocked")
        self.assertIn("SUBSTANCE_HEARTBEAT_HINT", r["errors"])
        self.assertNotIn("BAD_LEDGER_HINT", r["errors"])

    def test_substance_bad_hint_still_blocked(self):
        r = v7.validate_aligned(sub(ledger_hint="mesh"), now=NOW)
        self.assertIn("BAD_LEDGER_HINT", r["errors"])

    def test_canonical_collision_both_directions(self):
        with tempfile.TemporaryDirectory() as td:
            day = Path(td) / "2026" / "12" / "21"
            day.mkdir(parents=True)
            (day / "LIUDI202612210001.json").write_text("{}", encoding="utf-8")
            r = v7.validate_aligned(hb(), ledger=Path(td), now=NOW)
            self.assertEqual(r["verdict"], "blocked")
            self.assertIn("CANONICAL_COLLISION", r["errors"])
            (day / "LIUDI202612210001.json").unlink()
            (day / "LIUDI20261221001.json").write_text("{}", encoding="utf-8")
            r2 = v7.validate_aligned(sub(id="LIUDI202612210001"),
                                     ledger=Path(td), now=NOW)
            self.assertIn("CANONICAL_COLLISION", r2["errors"])

    def test_overwrite_same_id_blocked(self):
        with tempfile.TemporaryDirectory() as td:
            day = Path(td) / "2026" / "12" / "21"
            day.mkdir(parents=True)
            (day / "LIUDI20261221001.json").write_text("{}", encoding="utf-8")
            r = v7.validate_aligned(hb(), ledger=Path(td), now=NOW)
            self.assertIn("OVERWRITE_SENT_LETTER", r["errors"])

    def test_next_number_skips_heartbeat_seq(self):
        with tempfile.TemporaryDirectory() as td:
            day = Path(td) / "2026" / "12" / "21"
            day.mkdir(parents=True)
            (day / "LIUDI20261221001.json").write_text("{}", encoding="utf-8")
            self.assertEqual(base.next_number("LIUDI", "20261221", Path(td)),
                             "LIUDI202612210002")

    def test_audit_three_tiers(self):
        with tempfile.TemporaryDirectory() as td:
            day = Path(td)
            (day / "LIUDI20261221001.json").write_text(
                json.dumps(hb(), ensure_ascii=False), encoding="utf-8")
            (day / "LIUDI202612210002.json").write_text(
                json.dumps(sub(), ensure_ascii=False), encoding="utf-8")
            (day / "LIUDI202612210003.json").write_text(
                json.dumps(sub(id="LIUDI202612210003",
                               ledger_hint="heartbeat"),
                           ensure_ascii=False), encoding="utf-8")
            a = v7.audit_day_aligned(day)
            self.assertEqual((a["total"], a["pass"],
                              a["pass_with_alignment"], a["blocked"]),
                             (3, 1, 1, 1))

    def test_no_credential_material_in_source(self):
        src = Path(v7.__file__).read_text(encoding="utf-8")
        self.assertIsNone(base.CRED_RE.search(src))


if __name__ == "__main__":
    unittest.main()
