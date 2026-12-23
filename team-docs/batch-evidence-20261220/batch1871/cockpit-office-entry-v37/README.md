# 驾驶舱办公入口 v37 · 验收销账面样机（batch1871）

判定**验收销账面样机过 / 装席回执未到 flaw 未闭合 / 未部署**，
测试 **7/7 过**（本席实跑 unittest），凭证扫描 0 真命中
（命中仅带入的 guard 凭证形态正则与各版测试禁用词表本身）。
承 batch1858 v36 装席回执面（队列逐封分类+逐卡最优，
真跑 waiting，CMD007 已等 7.0 分）；本面补回执之后一格：
指挥官验收闸 + 销账模板 + 真账本销账信核对，
闸口径接 v36 队列面（v33 闸接 v32 单封面，本版接队列面）。

## 验收销账口径（写死防冒充）
- 只有指挥官显式 accept 才验收；非指挥官拒
  only_commander_can_accept。
- 无回执拒 not_arrived_no_prejudge 三卡点名；
  partial/待装/歧义拒 incomplete_missing_named
  逐卡点名 state+missing+from_letter，不许蒙混销账。
- 同封三卡齐 + 验收：accepted_pending_closure_letter，
  出销账模板（不带 id/ts_bj），execute 恒拒
  EXECUTE_RESERVED_COMMANDER_FLOW，生效旗不翻——
  模板不等于已销账。
- 跨封拼齐：只判 accepted_with_flaw_pending_closure，
  flaw=complete_across_receipts 照记进模板正文不消失，
  逐卡来源 card_sources 点名。
- 真账本已有 CMD 销账信 reply 同封齐回执 id 才判
  closed_by_commander_letter，四生效旗才翻 true；
  销账信不在账本不标 already_closed。
- 心跳/令前待装永不入队，承 v36 口径。

## 真跑（2026-12-21 00:39:53+08:00，只读真账本）
verdict=waiting_install_receipt_flaw_open；CMD007 已等
8.6 分钟 waiting，receipt_queue=[]，验收闸 refused/
not_arrived_no_prejudge 三卡点名；对照 diff matched 0 /
partial 0 / missing_all 5，closure_letter_id=null，
四生效旗全 false。回执未到不冒充已装席，也不等于未开工。

## 实物
- `cockpit_entry_v37.py` 6,512B `be81b524…`
- `test_cockpit_entry_v37.py` 4,557B `c7de3b45…`，7/7
  （无回执拒点名/partial 缺项点名/非指挥官拒/
  同封齐 ready→accepted 模板/跨封带 flaw 验收/
  真账本面/源码无凭证）
- `demo-output.json` 1,744B `cf3efe6c…`（真账本只读实跑）
- v36 及链原样带入哈希对平：v36 4,858B `b3a3b683…`、
  send_flow 17,488B `99068462…` 等，本包共 37 件
  （含本 README）

## 边界
真账本只读，不发信不 push、不部署、零 D1、零新凭证；
本地样机派生面不等于母舰驾驶舱生产接线。装席回执
三数实数、流水首封、CMD006 专属回执、头像恢复亲眼
实证未到前，不冒充两席同装生效/已恢复白天打法。
判定 2026-12-25；脑登记待 embedding。
通话 OFF_RESERVED，聊天 polling_2min，
realtime_claim=false。本线已空，可立刻补位。
