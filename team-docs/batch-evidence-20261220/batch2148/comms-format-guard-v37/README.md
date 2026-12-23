# 格式拦截 v37 · 验收销账面样机 v4（batch2148）

判定：**验收销账面 v4 样机过 / 真账本 accept 恒拒
incomplete_missing 逐项点名、四敲四心跳永不作验收源、
两案草案仍 blocked_pending_receipts 判待补，不冒充
装席/回执对平/同装生效**，测试 **431/431 过**（本席实跑
unittest discover：v7 14 + v8 12 + v9 13 + v10–v37 各 14），
凭证扫描 0 真命中（命中仅各版测试禁用词表正则本身）。

承 batch2141 v36 装席回执队列 v4（417/417）。v30 验收
销账 v3 闸接 v29 队列 v3、只认三敲排除点名；CMD011
四敲、LIUDI006 自动心跳到账后，本版验收闸改接 v36
队列 v4，intake 直喂 v32 对照 v4 + v33 草案闸 v4 +
v35 时间线 v4 账龄面标。

## 实物（整包 67 件）

- `comms_format_guard_v37.py` 10,780B `8c4226d2…`
  （验收销账面 v4，本版新）
- `test_comms_format_guard_v37.py` 8,762B `3a62e8ba…`，14/14
  （待装四敲 accept 拒点名/四敲永不作验收源/
  心跳永不作验收源/无核实 accept_with_flaw 拒/
  cross_check_v30 可见性成因/账龄 report_due 面标/
  单件带 flaw 草案/单件 accept 拒/同封齐验收草案/
  已销账拒而 reject 放行/reject 草案点名/
  非指挥官+未知动作+now 必注入/intake 草案 blocked/
  包角色+execute 拒+源码无凭证）
- `manifest.json` 13,262B `7139545b…`（64 件逐件字节+
  sha256 实算，增 `acceptance_closure_surface_v4` 标，
  alignment_decision 仍 null）
- `demo-output.json` 4,902B `d971da13…`（真账本只读实跑）
- v5/v7–v36 代码与测试、INSTALL.md 原样带入 63 件，
  与 batch2141 整包 diff 对平 drift=[]（仅 manifest/
  demo/README 本版更新 + v37 两件新增，__pycache__ 已清）

## 口径（写死防冒充）

- 裁决规矩照 v30/v23 不放松：只有指挥官能验收，
  非指挥官拒 only_commander_can_accept，未知动作拒；
  accept 只认同封三卡齐 ready_for_commander_acceptance，
  队列待补/跨封拼齐拒 incomplete_missing 逐项点名；
  accept_with_flaw 只认至少一项核实，无核实拒
  nothing_verified_to_accept，flaw 逐件照记不消失；
  reject 出驳回草案不销账；已有销账信 reply 同源拒
  already_closed（reject 除外）。
- 四敲 CMD008/009/010/011 单列
  knock_never_acceptance_source、心跳单列
  heartbeat_never_acceptance_source——敲门/心跳永不作
  验收源信、永不算核实项、不清回执行、不重置验收
  账龄；与 v30 并排对账 cross_check_v30，verdict/
  reason/verified 一致才对平，四敲可见性差单列
  knock_visibility_v4_only，严闸为准不许挑松闸。
- 验收账龄面标直取 v36/v35（waiting/knock_due/
  report_due + 队列空置分钟 + 距末敲分钟），面标
  不发信不敲人，上报/敲门归指挥官走流水。
- 草案信不带 id/ts_bj（流水分配），evidence 必填，
  execute 恒拒 EXECUTE_RESERVED_COMMANDER_FLOW：本面
  不发信不 push，指挥官亲手走流水销账才生效，草案
  阶段 effective 恒 false、逐项只标
  will_be_effective_after_closure_letter。

## 真跑（2026-12-21 01:45+08:00，git archive 取
origin/main `5d2b632a` 当日 mesh 17 封只读）

当日 mesh 17 件（CMD 11 / LIUDI 6＝心跳 4 + 实质 2；
新到 LIUDI202612210006 自动心跳 ts 01:41:24，只证
存活、非实质回执、不清项）。队列空 queue_ids=[]，
四敲与四心跳逐封排除点名；missing 三项
guard_v8/wake_v9/cmd006 均 no_receipt，verified 三项
全 None，decision=refused/incomplete_missing；
worst_age_tier=report_due 只标面，队列空置 73.7 分钟、
距末敲 CMD011 12.1 分钟；cross_check_v30 仅
knock_visibility_v4_only 一条、aligned_with_v30=true；
对照 contrast_flaw_open，diff matched 7/missing_all 5，
chain_ok=true；两案草案均 blocked_pending_receipts，
problems 逐行点名 guard_v8/wake_v9/cmd006 missing_all。
实质静默自 LIUDI003（00:30:47）至 01:45 约 74 分钟，
已过 40 分钟上报线、偏差入晨间包；心跳在推，
不冒充整席失联。CMD007 装席回执仍待，验收面过
不冒充真回执到齐，也不等于未开工。

## 边界

样机未入账本、未发信，入仓发信由指挥官亲手走流水；
现行生产仍 v6 流水（99068462/34/34），回滚留 v6，
唤醒仍 2 分钟轮询不冒充真实时；夜里照白天干、优化
不回退照记，头像恢复自述待亲眼实证；脑登记待
embedding，判定 2026-12-25；通话 OFF_RESERVED，
零 D1、零新凭证、不发信不 push。本线已空，可立刻补位。
