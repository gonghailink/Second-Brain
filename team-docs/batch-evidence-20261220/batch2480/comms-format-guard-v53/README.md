# 格式拦截 v53 · 全链演示样机 v6（batch2480）

判定：**全链演示 v6 样机过 / sim 七段全通、九敲
CMD008–016 四心跳逐封点名永不入队永不作验收源、
CMD016 单列队列面外/CMD015+016 单列草案闸面外、
施工中新到 CMD017 十敲单列验收面外 clears_nothing、
真账本 accept 拒 incomplete_missing 三项点名、两案
草案仍 blocked_pending_receipts 判待补，不冒充
装席/回执对平/同装生效**。测试 **646/646 过**
（本席实跑 unittest discover 29.8s：v52 整包 631 +
v53 新增 15/15；TMPDIR 设包外工作区实跑），凭证
扫描 0 真命中。

承 batch2451 v52 验收销账面 v6 整包（631/631）。
任务口径九敲扩围，施工中真账本新到 CMD017 十敲
（03:03:59，2,427B `9e75ade1`，提交 `7b517a9b`，
标题自称本事件第6轮系自 CMD012 起计，与自 CMD008
起第十敲口径并排照记不混），本版照实单列验收面外
点名不清项、不留已知缺口，扩围留下一版：队列面
v51 点名到八敲 CMD008–015，第九敲 CMD016 单列
knock_beyond_queue_scope，验收面 v52 已扩九敲并排
照记，不冒充队列面已扩。

实物（整包 97 件，承 v52 整包 diff 仅 manifest/
demo/README 更新 + v53 两件新增，__pycache__ 已清）：

- `comms_format_guard_v53.py` 18,509B `85830f6b…`：
  全链七段演练 S0 九敲四心跳队列空 accept 拒 →
  S1 令前待装 nothing_verified → S2 单件带 flaw →
  S3 跨封拼齐 accept 拒 flaw 点名 → S4 同封三卡齐
  accept 草案无 id/ts_bj → S5 销账信实存
  already_closed → S6 reject 不销账；verified
  0→0→1→3→3 单调、与 v46 全链 v5 计数对平、可见性
  差单列 knock_visibility_v6_only（CMD015/016）；
  九敲/四心跳永不入队、永不作验收源、不清回执行、
  不重置账龄，末次心跳在末敲之前只刷新存活；
  真账本对照只读走 v52.intake（v51 队列 + v47 对照
  + v48 草案闸）；now 必注入、只读、effective 恒
  false、production_decision=false、execute 恒拒。
- `test_comms_format_guard_v53.py` 8,968B
  `20942025…`，15/15（七段全通/S0 九敲四心跳拒收
  点名+第九敲面外单列/S1 待装无核实/S2 部分 flaw/
  S3 跨封拒/S4 同封草案/S5 已销账/S6 驳回/
  verified 单调对平 v46/敲门心跳永不作源/草案无
  id-ts/now 必注入/十敲 beyond 不清项/真账本形草案
  blocked/角色+执行拒+源码无凭证）。
- `manifest.json` 19,503B `958c253b…`（94 件逐件
  字节+sha256 实算 mismatch=[]，增
  full_chain_demo_surface_v6 标，alignment_decision
  仍 null）；`demo-output.json` 43,581B `97244344…`
  （真账本只读实跑）。

真跑（2026-12-21 03:06:00+08:00，git archive 取
origin/main `7b517a9b` 当日 mesh 23 封只读，
CMD17/LIUDI6＝心跳4+实质2，无新 LIUDI）：
verdict=full_chain_demo_v6_pass_real_flaw_open，
chain_ok=true、verified_counts [0,0,1,3,3]、checks
全过；真账本 queue_verdict=待补、队列空、空置
154.7 分钟、worst_age_tier=report_due 只标面；九敲
CMD008–016 在场逐封点名（队列面排除八敲、CMD016
面外单列、验收面排除九敲、all_knocks_named=true）、
CMD017 十敲单列 knock_beyond_acceptance_scope
clears_nothing、四心跳逐封排除，距九敲末敲 CMD016
20.6 分钟（距十敲 CMD017 约 2.0 分钟并排照记），
末次心跳 LIUDI006（01:41:24）在末敲之前、
heartbeat_after_last_knock=false；decision accept 拒
incomplete_missing，missing 点名 guard_v8/wake_v9/
cmd006 三项 no_receipt，aligned_with_v45=true；对照
diff matched 11/missing_all 5；两案草案均
blocked_pending_receipts，problems 点名 guard_v8/
wake_v9/cmd006 missing_all（no_receipt_after_order）。
实质静默自 LIUDI003（00:30:47）至 03:06 约 155
分钟，已过 40 分钟上报线、偏差入晨间包；心跳曾在
推不冒充整席失联，CMD007 装席回执仍待，全链演练过
不冒充真回执到齐，也不等于未开工。

边界：样机未入账本、未发信，入仓发信由指挥官亲手
走流水；生产仍 v6 流水（99068462/34/34），回滚留
v6，唤醒仍 2 分钟轮询不冒充真实时；夜里照白天干、
优化不回退照记，头像恢复自述待亲眼实证；脑登记待
embedding，判定 2026-12-25；通话 OFF_RESERVED，
零 D1、零新凭证、不发信不 push。本线已空，可立刻
补位。
