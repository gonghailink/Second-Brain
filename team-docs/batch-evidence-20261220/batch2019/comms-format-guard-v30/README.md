# 格式拦截 v30 · 验收销账面样机 v3（batch2019）

判定：**验收销账面 v3 样机过 / 真账本 accept 拒
incomplete_missing 逐项点名、三敲三心跳永不作源信、
两案草案仍 blocked_pending_receipts 判待补，不冒充
装席/回执对平/同装生效**，测试 **333/333 过**
（本席实跑 unittest discover：v7 14 + v8 12 + v9 13 +
v10–v30 各 14），凭证扫描 0 真命中（命中仅拦截器
凭证形态正则与各版测试禁用词表本身）。

承 batch1995 v29 装席回执队列面 v3（319/319）。
v23 验收销账 v2 闸接 v22 队列；三敲 CMD008/009/010、
自动心跳 LIUDI004/005 到账后，本版验收闸随闸升级：
直喂 v29 队列 v3（内含 v25 对照 + v26 草案闸 v3 +
v28 时间线 v3）。

## 实物（整包 53 件）

- `comms_format_guard_v30.py` 10,121B `171e5d18…`
  （验收销账面 v3，本版新）
- `test_comms_format_guard_v30.py` 7,049B `33bcf1d7…`，14/14
  （空队列 accept 拒点名三敲三心跳/非指挥官+未知动作拒/
  同封齐 accept 草案无 id ts/跨封 accept 拒 flaw 点名/
  跨封 accept_with_flaw 草案/部分核实 flaw+账龄面标/
  无核实敲门心跳永不作源/reject 草案点名不生效/
  已销账拒 reject 除外/cross_check_v23 可见性成因/
  队列空置面标/now 必注入/intake 草案 blocked/
  包角色+execute 拒+源码无凭证）
- `manifest.json` 8,736B `61867f90…`（50 件逐件字节+sha256
  实算，增 `acceptance_closure_surface_v3` 标，
  alignment_decision 仍 null）
- `demo-output.json` 3,701B `1851176a…`（真账本只读实跑）
- v5/v7–v29 代码与测试、INSTALL.md 原样带入 49 件，
  diff 对平 drift=[]（仅 manifest/demo/README 本版更新
  + v30 两件新增，__pycache__ 已清）

## 验收口径（写死防冒充）

- 裁决照 v23 不放松：只有指挥官能验收，非指挥官拒
  only_commander_can_accept，未知动作拒；accept 只认
  同封三卡齐 ready_for_commander_acceptance，队列待补/
  跨封拼齐拒 incomplete_missing 逐项点名；
  accept_with_flaw 只认至少一项核实，无核实拒
  nothing_verified_to_accept，flaw 逐件照记不消失；
  reject 出驳回草案不销账；已有销账信 reply 同源拒
  already_closed（reject 除外）。
- 闸接 v29 队列 v3：三敲单列 knock_never_acceptance_
  source、心跳单列 heartbeat_never_acceptance_source，
  永不作验收源信、永不算核实项、不清回执行、不重置
  验收账龄；与 v23 并排对账 cross_check_v23，
  verified 一致才对平，排除可见性差单列
  knock_heartbeat_visibility_only，严闸为准不挑松闸。
- 验收账龄面标直取 v29/v28（waiting/knock_due/
  report_due + 队列空置分钟）；面标不发信不敲人，
  上报/敲门归指挥官走流水。now 显式注入。
- 草案信不带 id/ts_bj（流水分配），evidence 必填，
  execute 恒拒 EXECUTE_RESERVED_COMMANDER_FLOW：
  本面不发信不 push，指挥官亲手走流水销账才生效，
  草案阶段 effective 恒 false。
- intake 直喂 v29：回执行未清，两案草案恒
  blocked_pending_receipts 逐行点名判待补；
  production_decision 恒 false，execute/enable 恒拒。

## 真跑（2026-12-21 01:23:11+08:00，只读真账本）

git archive 取 origin/main `a64463ae` 当日 mesh 15 封
（CMD 10/LIUDI 5，含三敲 CMD202612210010 与心跳
LIUDI202612210004、LIUDI202612210005）只读：

- verdict=待补，queue_ids=[]，decision accept 拒
  incomplete_missing，missing 三行点名
  （guard_v8/wake_v9 no_receipt + cmd006 专属回执缺）。
- 三敲 knock_never_acceptance_source、三心跳
  heartbeat_never_acceptance_source 逐封点名；
  cross_check_v23 仅 knock_heartbeat_visibility_only，
  aligned_with_v23=true。
- 队列空置 51.9 分钟（距 CMD007），worst_age_tier=
  report_due 面标（面标不发信）。
- 对照 contrast_flaw_open，diff matched 6（出站六令）/
  missing_all 5，sim_stage_contrast=
  S1_pending_before_order；两案 draft_status 均
  blocked_pending_receipts，problems 逐行点名
  guard_v8/wake_v9/cmd006 missing_all
  （no_receipt_after_order）。

CMD007 装席回执仍待，验收面过不冒充真回执到齐，
也不等于未开工；report_due 只是面标，上报/敲门归
指挥官走流水。

## 边界

样机未入账本、未发信，入仓发信由指挥官亲手走流水；
现行生产仍 v6 流水（99068462/34/34），回滚留 v6，
唤醒仍 2 分钟轮询不冒充真实时；夜里照白天干、优化
不回退照记，头像恢复自述待亲眼实证；脑登记待
embedding，判定 2026-12-25；通话 OFF_RESERVED，
零 D1、零新凭证、不发信不 push。本线已空，可立刻补位。
