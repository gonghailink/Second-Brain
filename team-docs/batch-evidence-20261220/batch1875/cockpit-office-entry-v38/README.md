# 驾驶舱办公入口 v38 · 全链演示样机（batch1875）

判定**全链演示样机过 / 装席回执未到 flaw 未闭合 / 未部署**，
测试 **9/9 过**（本席实跑 unittest），凭证扫描 0 真命中。
承 batch1871 v37 验收销账面（闸接 v36 队列面，
真跑 waiting，CMD007 已等 8.6 分）；本面把队列面
全链串成可复跑七段演示（sim 只在内存构造信件，
真账本只读对照单列）。

## 全链七段（口径写死防冒充）
- S0 无回执：验收拒 not_arrived_no_prejudge 三卡点名。
- S1 待装照记（令后 sim）：拒 incomplete_missing_named，
  W4/W5 still_pending_install 逐卡点名，待装不算装席。
- S2 partial 回执：拒，缺项逐卡点名
  （W4 缺 selftest_13_13 等）。
- S3 同封三卡齐未验收：ready_pending_commander_accept，
  生效旗不翻。
- S4 指挥官显式验收：accepted_pending_closure_letter，
  销账模板出（不带 id/ts_bj），execute 恒拒
  EXECUTE_RESERVED_COMMANDER_FLOW，生效旗仍不翻。
- S5 跨封拼齐验收：accepted_with_flaw_pending_closure，
  flaw=complete_across_receipts 照记，生效旗不翻。
- S6 销账信实存（sim 构造、sim_only 标）：
  already_closed，四生效旗才翻 true。
- sim 到齐/翻旗不冒充真回执到齐/两席同装生效；
  心跳/令前待装永不入队，承 v36 口径。

## 真跑（2026-12-21 00:40:52+08:00，只读真账本）
verdict=full_chain_demo_pass_real_flaw_open，
sim_chain_ok=true；真账本
waiting_install_receipt_flaw_open，CMD007 已等
9.6 分钟 waiting，receipt_queue=[]，验收闸 refused/
not_arrived_no_prejudge 三卡点名；对照 diff
matched 0 / partial 0 / missing_all 5，
closure_letter_id=null，四生效旗全 false。
回执未到不冒充已装席，也不等于未开工。

## 实物
- `cockpit_entry_v38.py` 7,047B `c3f72a37…`
- `test_cockpit_entry_v38.py` 3,526B `25510660…`，9/9
  （S0–S6 七段/真账本面/源码无凭证）
- `demo-output.json` 6,607B `1fd27e97…`
  （sim 七段+真账本只读实跑）
- v37 及链原样带入哈希对平：v37 6,512B `be81b524…`、
  send_flow 17,488B `99068462…` 等，本包共 39 件
  （含本 README；与 v37 包 diff 仅新增 v38 代码+测试、
  demo 刷新、README 更新，其余逐件一致）

## 边界
真账本只读，不发信不 push、不部署、零 D1、零新凭证；
本地样机派生面不等于母舰驾驶舱生产接线。装席回执
三数实数、流水首封、CMD006 专属回执、头像恢复亲眼
实证未到前，不冒充两席同装生效/已恢复白天打法。
判定 2026-12-25；脑登记待 embedding。
通话 OFF_RESERVED，聊天 polling_2min，
realtime_claim=false。本线已空，可立刻补位。
