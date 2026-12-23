# 驾驶舱办公入口 v41 · 验收销账面 v2 样机（batch1905）

判定**验收销账面 v2 样机过 / 装席回执未到
flaw 未闭合 / 未部署**，测试 **7/7 过**
（本席实跑 unittest），凭证扫描 0 真命中。
承 batch1891 v40 装席回执面 v2（队列空、排除
11 封逐封点名、对照 diff matched 0 / partial 0 /
missing_all 5，CMD007 已等 16.8 分 knock_due）；
本面补回执之后一格 v2，闸接 v40 队列面
（v37 闸接 v36 队列面，本版接排除点名面）。

## 验收销账面 v2 口径（写死防冒充）
- 只有指挥官显式 accept 才验收，非指挥官拒
  only_commander_can_accept。
- 无回执拒 not_arrived_no_prejudge 三卡点名，
  排除清单原样带入并标 excluded_count 与
  knock_excluded；敲门/心跳/令前待装不垫场。
- partial/待装/歧义拒 incomplete_missing_named
  逐卡点名 state+missing+from_letter，不蒙混销账。
- 同封三卡齐+验收判 accepted_pending_closure_
  letter，出销账模板（不带 id/ts_bj），execute 恒拒
  EXECUTE_RESERVED_COMMANDER_FLOW，生效旗不翻，
  模板不等于已销账。
- 跨封拼齐只判 accepted_with_flaw_pending_
  closure，flaw=complete_across_receipts 照记进
  模板正文、逐卡来源点名，生效旗不翻。
- 真账本已有 CMD 销账信 reply 同封齐回执 id
  才判 closed_by_commander_letter，四生效旗才翻；
  销账信不在账本不标。

## 真跑（2026-12-21 00:50:32+08:00，只读真账本）
verdict=waiting_install_receipt_flaw_open；
当日 mesh 11 件，CMD007 已等 19.3 分钟
knock_due，receipt_queue=[]，排除 11 封，
验收闸 refused/not_arrived_no_prejudge 三卡点名
（excluded_count=11、knock_excluded=true）；
对照 diff matched 0 / partial 0 / missing_all 5，
closure_letter_id=null，四生效旗全 false。
回执未到不冒充已装席，也不等于未开工。

## 实物
- `cockpit_entry_v41.py` 4,783B `a7112cfd…`
- `test_cockpit_entry_v41.py` 4,795B `e5b1430d…`，7/7
  （无回执拒排除点名/partial 缺项点名/非指挥官拒/
  同封齐 ready→accepted 模板/跨封带 flaw 验收/
  真账本面/源码无凭证）
- `demo-output.json` 3,470B `44d8a8e0…`
  （真账本只读实跑）
- v40 及链原样带入哈希对平：v40 5,740B
  `9ef234ea…`、send_flow 17,488B `99068462…` 等，
  本包共 45 件（含本 README；与 v40 包 diff 仅
  新增 v41 代码+测试、demo 刷新、README 更新，
  其余逐件一致）

## 边界
真账本只读，不发信不 push、不部署、零 D1、
零新凭证；本地样机派生面不等于母舰驾驶舱
生产接线。装席回执三数实数、流水首封、CMD006
专属回执、头像恢复亲眼实证未到前，不冒充两席
同装生效/已恢复白天打法。判定 2026-12-25；
脑登记待 embedding。通话 OFF_RESERVED，聊天
polling_2min，realtime_claim=false。
本线已空，可立刻补位。
