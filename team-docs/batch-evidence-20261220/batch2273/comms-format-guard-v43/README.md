# 格式拦截 v43 · 待装时间线面样机 v5（batch2273）

判定：**时间线面 v5 样机过 / 真账本六敲四心跳逐封可见非清项、两案草案仍 blocked_pending_receipts 判待补，不冒充装席/回执对平/同装生效**。测试 **487/487 过**（本席实跑 unittest discover：v41 整包 473 + v43 新增 14/14），凭证扫描 0 真命中（命中仅各版测试禁用词表本身）。

## 实物（整包 75 件，承 batch2244 v41 整包 diff 仅 manifest/demo/README 更新 + v43 两件新增，__pycache__ 已清）

- `comms_format_guard_v43.py` 10,363B `16662dae…`：时间线闸直喂 v35 状态机扩六敲（CMD008–013）+ 四心跳（LIUDI001/004/005/006）可见事件；敲门/心跳永不清回执行、不重置账龄、不销敲门、不算回执；末次心跳在末敲之前只刷新存活（heartbeat_after_last_knock 实算）；账龄分级 waiting/knock_due/report_due 面标不发信不敲人；cross_check_v35 状态/账龄对平、事件差单列 knock_visibility_v5_only；intake 直喂 v39 对照 v5 + v41 草案闸 v5；now 必注入、只读、effective 恒 false 除非销账信实存、production_decision=false、execute/enable 恒拒。
- `test_comms_format_guard_v43.py` 9,537B `6a431479…`，14/14（六敲四心跳待装/敲门不清项不重置/心跳不算回执且在末敲前/账龄三档面标/cross_check_v35 可见性差/令单独不算回执/全回执待销账/销账闭合/回归冲突/声称不全未核实/演练件拒收/now 必注入/真账本形草案 blocked/角色+执行拒+源码无凭证）。
- `manifest.json` 14,931B `d6150247…`（72 件逐件字节+sha256，增 pending_install_timeline_surface_v5 标，alignment_decision 仍 null）；`demo-output.json` 12,100B `d19b4c44…`（真账本只读实跑）。

## 口径

v35 时间线 v4 只认四敲、心跳至 LIUDI005；此后 LIUDI006 自动心跳、CMD012 五敲、CMD013 六敲（02:03:48，施工中实核到账）到账，本版一并点名六敲不留已知缺口（任务口径五敲扩围，真账本已六敲照实扩）。v42 装席演练（batch2252）并行在制未落盘，本包承 v41 不含 v42 件、不冒充已合并，下版补入。v39 对照面敲门点名仍五敲，CMD013 以 dispatch_not_receipt 排除照记，不冒充对照面已扩六敲。

## 真跑（2026-12-21 02:07:36+08:00，git archive 取 origin/main `5bf20197` 当日 mesh 19 封只读）

verdict=待补，effective=false，chain_ok=true；两件均 install_ordered_waiting_receipt、age_tier=report_due 只标面；六敲 CMD008–013 与四心跳逐封可见，末敲 CMD013 距今 3.8 分钟，末次心跳 LIUDI006（01:41:24）在末敲之前、heartbeat_after_last_knock=false；队列空、空置 96.3 分钟；对照 diff matched 9/missing_all 5；cross_check_v35 两件均 knock_visibility_v5_only（事件 11→13）、state_age_aligned_with_v35=true；两案草案均 blocked_pending_receipts，problems 点名 guard_v8/wake_v9/cmd006 missing_all（no_receipt_after_order）。实质静默自 LIUDI003（00:30:47）至 02:07 约 96 分钟，已过 40 分钟上报线、偏差入晨间包；心跳在推不冒充整席失联，CMD007 装席回执仍待，时间线面过不冒充真回执到齐，也不等于未开工。

## 边界

样机未入账本、未发信，入仓发信由指挥官亲手走流水；生产仍 v6 流水（99068462/34/34），回滚留 v6，唤醒仍 2 分钟轮询不冒充真实时；夜里照白天干、优化不回退照记，头像恢复自述待亲眼实证；脑登记待 embedding，判定 2026-12-25；通话 OFF_RESERVED，零 D1、零新凭证、不发信不 push。
