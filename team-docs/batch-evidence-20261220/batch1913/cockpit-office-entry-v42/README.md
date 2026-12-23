# 驾驶舱办公入口 v42 · 全链演示样机 v2（batch1913）

判定**全链演示 v2 样机过 / 装席回执未到
flaw 未闭合 / 未部署**，测试 **8/8 过**
（本席实跑 unittest），凭证扫描 0 真命中
（唯一命中为测试禁用词表本身）。
承 batch1905 v41 验收销账面 v2（闸接 v40 排除
点名队列面，真跑 waiting、CMD007 已等 19.3 分
knock_due、排除 11 封）；本面把 v2 链串成可复跑
七段演示，sim 只在内存构造信件，真账本只读对照
单列（v38 全链演示接 v36/v37 面，本版接 v40/v41 面）。

## 全链演示 v2 口径（写死防冒充）
- S0 无回执但有敲门/心跳/令前待装：排除逐封点名
  （knock_command_not_receipt / heartbeat_not_receipt /
  before_install_order_not_install_receipt），验收拒
  not_arrived_no_prejudge 三卡点名，excluded_count=3、
  knock_excluded=true 照记，排除不垫场不清项。
- S1 令后待装照记：拒 incomplete_missing_named，
  still_pending_install 逐卡点名，待装不算装席。
- S2 partial 回执：拒，缺项逐卡点名
  （W4 缺 selftest_13_13 等）。
- S3 同封三卡齐未验收：ready_pending_commander_
  accept，生效旗不翻。
- S4 指挥官显式验收：accepted_pending_closure_
  letter，销账模板出（不带 id/ts_bj），execute 恒拒
  EXECUTE_RESERVED_COMMANDER_FLOW，生效旗仍不翻；
  非指挥官验收拒 only_commander_can_accept 单列核。
- S5 跨封拼齐验收：accepted_with_flaw_pending_
  closure，flaw=complete_across_receipts 照记进模板，
  生效旗不翻。
- S6 销账信实存（sim 构造、sim_only 标）：才判
  already_closed，四生效旗才翻 true。sim 到齐/翻旗
  不冒充真回执到齐/两席同装生效。

## 真跑（2026-12-21 00:54:03+08:00，只读真账本）
verdict=full_chain_demo_v2_pass_real_flaw_open，
sim_chain_ok=true；真账本 waiting_install_receipt_
flaw_open，当日 mesh 12 件，CMD007 已等 22.8 分钟
knock_due，receipt_queue=[]，排除 12 封逐封点名
（含 CMD008 敲门、CMD009 指挥官令，均非回执），
验收闸 refused/not_arrived_no_prejudge 三卡点名
（excluded_count=12、knock_excluded=true）；对照
diff matched 0 / partial 0 / missing_all 5，
closure_letter_id=null，四生效旗全 false。
回执未到不冒充已装席，也不等于未开工。

## 实物
- `cockpit_entry_v42.py` 8,632B `09727914…`
- `test_cockpit_entry_v42.py` 3,547B `93be9093…`，8/8
  （S0 排除点名拒/S1 待装不算装席/S2 partial 缺项
  点名/S3-S4 ready→accepted 模板/S5 跨封 flaw 照记/
  S6 sim 销账翻旗 sim_only/真账本面/源码无凭证）
- `demo-output.json` 9,154B `9aaf1374…`
  （sim 七段+真账本只读实跑）
- v41 及链原样带入哈希对平：v41 4,783B
  `a7112cfd…`、send_flow 17,488B `99068462…` 等，
  本包共 47 件（含本 README；与 v41 包 diff 仅
  新增 v42 代码+测试、demo 刷新、README 更新，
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
