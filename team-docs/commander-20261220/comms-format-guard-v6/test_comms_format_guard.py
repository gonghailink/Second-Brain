import copy
import tempfile
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path

from comms_format_guard import next_number, occupied, validate

BJ = timezone(timedelta(hours=8))
NOW = datetime(2026, 12, 20, 23, 55, tzinfo=BJ)
BASE = {
    "id": "CMD202612200111", "from_member": "commander", "to": "liudi",
    "title": "开工：格式拦截样机两席同装",
    "body": "六弟，推仓前先过 comms_format_guard check，拦下改好再发，不覆盖已发信。",
    "ts_bj": "2026-12-20T23:55:00+08:00", "reply_to": "LIUDI202612200108",
    "evidence": "batch1596/comms-format-guard", "ledger_hint": "asset",
    "switch_word": "开工", "slot": "D",
}


class GuardTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.ledger = Path(self.tmp.name)
        (self.ledger / "CMD202612200110.json").write_text("{}", encoding="utf-8")
        (self.ledger / "LIUDI20261220043.json").write_text("{}", encoding="utf-8")

    def tearDown(self):
        self.tmp.cleanup()

    def check(self, mut):
        letter = copy.deepcopy(BASE)
        mut(letter)
        return validate(letter, ledger=self.ledger, now=NOW)

    def test_valid_passes(self):
        self.assertEqual(self.check(lambda l: None), [])

    def test_missing_six_field_blocked(self):
        self.assertIn("MISSING_TS_BJ", self.check(lambda l: l.pop("ts_bj")))

    def test_bad_switch_word_blocked(self):
        self.assertIn("BAD_SWITCH_WORD", self.check(lambda l: l.update(switch_word="随便")))

    def test_title_switch_mismatch_blocked(self):
        self.assertIn("TITLE_SWITCH_MISMATCH", self.check(lambda l: l.update(title="销账：其实是开工")))

    def test_heartbeat_carries_substance_blocked(self):
        def mut(l):
            l.update(switch_word="心跳", title="心跳：三数齐验收过", body="心跳，顺带销账闭环生效。")
        self.assertIn("HEARTBEAT_CARRIES_SUBSTANCE", self.check(mut))

    def test_overwrite_sent_blocked(self):
        self.assertIn("OVERWRITE_SENT_LETTER", self.check(lambda l: l.update(id="CMD202612200110")))

    def test_variant_seq_occupied_blocked(self):
        def mut(l):
            l.update(id="LIUDI202612200043", from_member="liudi", to="commander")
        self.assertIn("SEQ_VARIANT_OCCUPIED", self.check(mut))

    def test_id_date_ts_mismatch_blocked(self):
        self.assertIn("ID_DATE_TS_MISMATCH", self.check(lambda l: l.update(ts_bj="2026-12-19T23:55:00+08:00")))

    def test_evidence_required_for_closure(self):
        def mut(l):
            l.update(switch_word="销账", title="销账：样机", evidence="")
        self.assertIn("MISSING_EVIDENCE", self.check(mut))

    def test_credential_suspect_blocked(self):
        self.assertIn("CREDENTIAL_SUSPECT", self.check(lambda l: l.update(body="token: abcdefgh12345678")))

    def test_next_is_max_plus_one_never_backfills_gap(self):
        # v5 裁定：账本有 110、001-109 全是空档也不回填（LIUDI095 教训）
        self.assertEqual(next_number("CMD", "20261220", self.ledger), "CMD202612200111")
        (self.ledger / "CMD202612200001.json").write_text("{}", encoding="utf-8")
        self.assertEqual(next_number("CMD", "20261220", self.ledger), "CMD202612200111")
        # 变体号同样进 max：LIUDI 变体 43 占位 → 下一号 44 不回填 001
        self.assertEqual(next_number("LIUDI", "20261220", self.ledger), "LIUDI202612200044")

    def test_team_docs_heading_occupies_and_body_ref_does_not(self):
        td = Path(self.tmp.name) / "team-docs" / "liudi-20261220"
        td.mkdir(parents=True)
        # LIUDI095 实物形态：文件名无号、首行标题自报号；正文引用 108 不占
        (td / "cmd092-receipt-2026-12-20.md").write_text(
            "# LIUDI202612200095 回执 · 承 CMD092\n\n正文引用 LIUDI202612200108 不占号。\n",
            encoding="utf-8")
        occ = occupied(self.ledger, td.parent)
        self.assertIn(("LIUDI", "20261220", 95), occ)
        self.assertNotIn(("LIUDI", "20261220", 108), occ)
        # max(变体43, 标题95)+1=96，空档 44-94 不回填
        self.assertEqual(next_number("LIUDI", "20261220", self.ledger, td.parent),
                         "LIUDI202612200096")

    def test_validate_blocks_team_docs_occupied_id(self):
        td = Path(self.tmp.name) / "team-docs"
        td.mkdir()
        (td / "receipt.md").write_text("# CMD202612200111 回执\n", encoding="utf-8")
        letter = copy.deepcopy(BASE)  # id=CMD...0111，mesh 无此件
        errs = validate(letter, ledger=self.ledger, now=NOW, team_docs=td)
        self.assertIn("SEQ_VARIANT_OCCUPIED", errs)


if __name__ == "__main__":
    unittest.main()
