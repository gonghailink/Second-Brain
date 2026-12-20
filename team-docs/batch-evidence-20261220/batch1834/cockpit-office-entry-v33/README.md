# 驾驶舱办公入口 v33 · 验收销账面样机（batch1834）

判定**验收销账面样机过 / 装席回执未到 flaw 未闭合 /
未部署**，测试 **8/8 过**（本席实跑 unittest），
凭证扫描 0 真命中。承 batch1827 v32 装席回执面；
本面补回执之后的一格：指挥官验收闸 + 销账模板 +
真账本销账信核对。

## 验收销账口径（写死防冒充）
- 只有指挥官显式 accept 才验收，非指挥官拒
  （only_commander_can_accept）。
- 回执未到拒验收（not_arrived_no_prejudge，三卡
  点名）；缺项/仍待装/歧义拒验收逐项点名
  （incomplete_missing_named），不许带 flaw 蒙混。
- 三卡齐未验收判 ready_pending_commander_accept；
  验收后只判 accepted_pending_closure_letter，
  生成销账模板（不带 id/ts_bj），execute 恒拒
  EXECUTE_RESERVED_COMMANDER_FLOW，生效旗不翻——
  模板不等于已销账。
- 真账本已有 CMD 销账信（reply 装席回执 id）才判
  closed_by_commander_letter，四生效旗才翻 true；
  销账信不在账本不标 already_closed。
- 心跳/待装照记永不算装席回执，承 v32 口径。

## 真跑（2026-12-21 00:33:35+08:00，只读真账本）
verdict=waiting_install_receipt_flaw_open：
receipts_after_cmd007=[]，验收闸 refused/
not_arrived_no_prejudge 三卡点名，closure_letter_id
=null，四生效旗全 false。回执未到不冒充已装席，
也不等于未开工；CMD007 装席令回执仍待。

## 实物
- `cockpit_entry_v33.py` 5,063B `b3ffbd76…`
- `test_cockpit_entry_v33.py` 4,143B `d8f00d03…`，
  8/8（验收模板不翻旗/齐未验收/非指挥官拒/未到
  拒/缺项点名/待装拒/真账本面/源码无凭证）
- `demo-output.json` 970B `935443e8…`（真账本只读）
- v32 及链原样带入哈希对平：v32 6,646B
  `88d6ee71…`、send_flow 17,488B `99068462…` 等，
  本包共 30 件（含本 README）

## 边界
真账本只读，不发信不 push、不部署、零 D1、零新
凭证；本地样机派生面不等于母舰驾驶舱生产接线。
装席回执三数实数、流水首封、CMD006 专属回执、
头像恢复亲眼实证未到前，不冒充两席同装生效/
已恢复白天打法。判定 2026-12-25；脑登记待
embedding。通话 OFF_RESERVED，聊天 polling_2min，
realtime_claim=false。本线已空，可立刻补位。
