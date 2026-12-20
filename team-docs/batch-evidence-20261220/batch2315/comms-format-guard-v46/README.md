# 格式拦截 v46 · 全链演练样机 v5（batch2315）

判定：**全链演练 v5 样机过 / sim 七段全通、七敲四心跳
逐封点名永不入队永不作验收源、真账本 accept 拒
incomplete_missing 三项点名、两案草案仍
blocked_pending_receipts 判待补，不冒充装席/回执
对平/同装生效**。测试 **543/543 过**（本席实跑
unittest discover：v45 整包 529 + v46 新增 14/14；
/tmp 满改 TMPDIR 工作区实跑），凭证扫描 0 真命中
（命中仅守卫与各版测试禁用词表正则本身）。

承 batch2296 v45 验收销账面 v5（529/529）。任务口径
六敲扩围，施工中真账本新到 CMD014 七敲（02:13:42），
本版照实扩七敲不留已知缺口：队列面 v44 点名到六敲
CMD008-013，第七敲单列 knock_beyond_queue_surface_v5，
验收面 v45 已扩七敲并排照记，不冒充队列面已扩。

## 实物（整包 83 件，承 v45 整包 diff 仅
manifest/demo/README 更新 + v46 两件新增，
__pycache__ 已清）

- `comms_format_guard_v46.py` 17,439B `083e5201…`：
  全链七段演练 S0 七敲四心跳队列空 accept 拒 →
  S1 令前待装 nothing_verified → S2 单件带 flaw →
  S3 跨封拼齐 accept 拒 flaw 点名 → S4 同封三卡齐
  accept 草案无 id/ts_bj → S5 销账信实存
  already_closed → S6 reject 不销账；verified
  0→0→1→3→3 单调、与 v38 全链 v4 计数对平、可见性
  差单列 knock_visibility_v5_only（CMD012-014）；
  七敲/四心跳永不入队、永不作验收源、不清回执行、
  不重置账龄，末次心跳在末敲之前只刷新存活；
  真账本对照只读走 v45.intake（v44 队列 + v39 对照
  + v41 草案闸）；now 必注入、只读、effective 恒
  false、production_decision=false、execute 恒拒。
- `test_comms_format_guard_v46.py` 7,047B
  `046f8a8f…`，14/14（七段全通/S0 七敲四心跳拒收
  点名+第七敲面外单列/S1 待装无核实/S2 部分 flaw/
  S3 跨封拒/S4 同封草案/S5 已销账/S6 驳回/
  verified 单调对平 v38/敲门心跳永不作源/草案无
  id-ts/now 必注入/真账本形草案 blocked/角色+执行
  拒+源码无凭证）。
- `manifest.json` 16,584B `6280d299…`（80 件逐件
  字节+sha256 实算，增 acceptance_closure_surface_v5
  与 full_chain_demo_surface_v5 标，alignment_decision
  仍 null）；`demo-output.json` 31,059B `d00e1f90…`
  （真账本只读实跑）。

## 真跑（2026-12-21 02:18:43+08:00，git archive
取 origin/main `0bb3470d` 当日 mesh 20 封只读）

verdict=full_chain_demo_v5_pass_real_flaw_open，
chain_ok=true、verified_counts [0,0,1,3,3]、checks
全过；真账本 queue_verdict=待补、队列空、空置
107.4 分钟、worst_age_tier=report_due 只标面；七敲
CMD008-014 在场逐封点名（队列面排除六敲、CMD014
面外单列、验收面排除七敲、all_knocks_named=true）、
四心跳逐封排除，距末敲 CMD014 5.0 分钟，末次心跳
LIUDI006（01:41:24）在末敲之前、
heartbeat_after_last_knock=false；decision accept 拒
incomplete_missing，missing 点名 guard_v8/wake_v9/
cmd006 三项 no_receipt，aligned_with_v37=true；对照
diff matched 9/missing_all 5；两案草案均
blocked_pending_receipts，problems 点名 guard_v8/
wake_v9/cmd006 missing_all（no_receipt_after_order）。
实质静默自 LIUDI003（00:30:47）至 02:18 约 108
分钟，已过 40 分钟上报线、偏差入晨间包；心跳曾在推
不冒充整席失联，CMD007 装席回执仍待，全链演练过
不冒充真回执到齐，也不等于未开工。

## 边界

样机未入账本、未发信，入仓发信由指挥官亲手走流水；
生产仍 v6 流水（99068462/34/34），回滚留 v6，唤醒
仍 2 分钟轮询不冒充真实时；夜里照白天干、优化不
回退照记，头像恢复自述待亲眼实证；脑登记待
embedding，判定 2026-12-25；通话 OFF_RESERVED，
零 D1、零新凭证、不发信不 push。
