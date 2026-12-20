# 格式拦截 v45 · 验收销账面样机 v5（batch2296）

判定：**验收销账面 v5 样机过 / 真账本 accept 拒 incomplete_missing 逐项点名、七敲四心跳永不作验收源、两案草案仍 blocked_pending_receipts 判待补，不冒充装席/回执对平/同装生效**。测试 **529/529 过**（本席实跑 unittest discover：v44 整包 515 + v45 新增 14/14；/tmp 满改 TMPDIR 工作区实跑），凭证扫描 0 真命中（命中仅守卫与各版测试禁用词表正则本身）。

承 batch2289 v44 装席回执队列 v5（515/515）。任务口径六敲扩围，施工中真账本新到 CMD014 七敲（02:13:42），本版照实扩七敲不留已知缺口。

## 实物（整包 81 件，承 batch2289 v44 整包 diff 仅 manifest/demo/README 更新 + v45 两件新增，__pycache__ 已清）

- `comms_format_guard_v45.py` 11,853B `9dbbfec4…`：验收闸改接 v44 队列 v5，七敲 CMD008–014 单列 knock_never_acceptance_source、四心跳单列 heartbeat_never_acceptance_source，永不作验收源/不算核实项/不清回执行/不重置账龄；裁决照 v37 不放松（只指挥官、accept 只认同封三卡齐、accept_with_flaw 只认至少一项核实、reject 不销账、already_closed 拒）；cross_check_v37 verified 对平、七敲可见性差单列 knock_visibility_v5_only；账龄面标直取 v44/v43，距末敲按实存 ts 实算、末次心跳在末敲之前只刷新存活；草案无 id/ts_bj、evidence 必填、effective 恒 false、execute 恒拒指挥官流水；intake 直喂 v39 对照 v5 + v41 草案闸 v5；now 必注入、只读、production_decision=false。
- `test_comms_format_guard_v45.py` 9,657B `f3891d33…`，14/14（七敲待装 accept 拒点名/七敲永不作验收源/四心跳永不作验收源/无核实 accept_with_flaw 拒/cross_check_v37 可见性差/账龄 report_due 面标+心跳在末敲前/单项带 flaw 草案/单项 accept 拒/同封全齐 accept 草案/已销账拒 reject 放行/reject 草案点名/角色+动作+now 拒/真账本形草案 blocked/角色+执行拒+源码无凭证）。
- `manifest.json` 16,175B `68c6f62b…`（78 件逐件字节+sha256，增 acceptance_closure_surface_v5 标，alignment_decision 仍 null）；`demo-output.json` 5,511B `3cb1e2d7…`（真账本只读实跑）。

## 真跑（2026-12-21 02:16+08:00，git archive 取 origin/main `a5875df6` 当日 mesh 20 封只读）

verdict=待补，effective=false，chain_ok=true；队列空、空置 104.7 分钟、worst_age_tier=report_due 只标面；七敲 CMD008–014 与四心跳逐封排除点名，距末敲 CMD014 2.3 分钟，末次心跳 LIUDI006（01:41:24）在末敲之前、heartbeat_after_last_knock=false；decision accept 拒 incomplete_missing，missing 点名 guard_v8/wake_v9/cmd006 三项 no_receipt，source_is_knock_or_heartbeat=false；cross_check_v37 仅 knock_visibility_v5_only（v37 四敲→v45 七敲）、aligned_with_v37=true；对照 diff matched 9/missing_all 5；两案草案均 blocked_pending_receipts，problems 点名 guard_v8/wake_v9/cmd006 missing_all（no_receipt_after_order）。实质静默自 LIUDI003（00:30:47）至 02:16 约 105 分钟，已过 40 分钟上报线、偏差入晨间包；心跳曾在推不冒充整席失联，CMD007 装席回执仍待，验收面过不冒充真回执到齐，也不等于未开工。

## 边界

样机未入账本、未发信，入仓发信由指挥官亲手走流水；生产仍 v6 流水（99068462/34/34），回滚留 v6，唤醒仍 2 分钟轮询不冒充真实时；夜里照白天干、优化不回退照记，头像恢复自述待亲眼实证；脑登记待 embedding，判定 2026-12-25；通话 OFF_RESERVED，零 D1、零新凭证、不发信不 push。
