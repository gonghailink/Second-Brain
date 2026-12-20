# 格式拦截 v52 · 验收销账面样机 v6（batch2451）

判定：**验收销账面 v6 样机过 / 闸接 v51 队列 v6、
九敲 CMD008–016 四心跳逐封点名永不作验收源、
CMD016 单列队列面外/CMD015+016 单列草案闸面外
点名不清项、真队列空 accept 拒 incomplete_missing、
两案草案仍 blocked_pending_receipts 判待补，不冒充
装席/回执对平/同装生效**。测试 **631/631 过**
（本席实跑 unittest discover 22.2s：v50 整包 600 +
v51 新增 15 + v52 新增 16/16；TMPDIR 设包外工作区
实跑，manifest 未更新时演练类 29 失败、更新后全过，
照记），凭证扫描 0 真命中。

承 batch2421 v51 装席回执队列 v6 整包（代码
10,929B `253e8fb1…`、测试 15 件、manifest 90 件
实算对平；其 README 仍为 v50 副本未定稿，照记不
冒充 v51 已定稿验收）。v45 验收 v5 只认七敲
CMD008–014；此后 CMD015 八敲（02:24:55）、CMD016
九敲（02:45:25，2,377B `1b2bce71`，标题自称本
事件第5轮系自 CMD012 起计，与自 CMD008 起第九敲
口径并排照记不混）到账。本版验收闸随闸升级、九敲
点名扩围：裁决规矩照 v45 不放松（只有指挥官能
验收、accept 只认同封三卡齐、accept_with_flaw 只认
至少一项核实、reject 出草案不销账、已有销账信
already_closed）；九敲四心跳永不作验收源、永不算
核实项、不清回执行、不重置账龄、不销敲门；CMD016
单列 knock_beyond_queue_scope（队列面 v51 敲门表
只到 CMD015、queue_reads_cmd016_row=false，不冒充
队列已扩九敲），CMD015/016 单列
knock_beyond_draft_gate_scope（草案闸十一令未含
两敲、draft_gate_reads_cmd015_cmd016_rows=false）；
九敲之后新到敲门单列 knock_beyond_acceptance_scope
clears_nothing，扩围留下一版；与 v45 并排
cross_check_v45，verified 一致才对平、差只许
knock_visibility_v6_only。intake 直喂 v47 对照 v6 +
v48 草案闸 v6，两案草案恒 blocked_pending_receipts
判待补；草案信不带 id/ts_bj、evidence 必填、execute
恒拒，effective 恒 false 除非指挥官亲手走流水销账。

实物（整包 95 件，承 v51 整包 diff 仅 manifest/
demo/README 更新 + v52 两件新增，__pycache__ 已清）：

- `comms_format_guard_v52.py` 14,908B `47b73db6…`：
  验收销账 v6 闸接 v51 队列 + 九敲点名扩围；now
  必注入、只读账本、production_decision=false、
  execute/enable 恒拒。
- `test_comms_format_guard_v52.py` 10,253B
  `42600968…`，16/16（九敲待装 accept 拒点名、九敲
  永不作源、CMD016 队列/草案面外点名、十敲 beyond
  不清项、四心跳永不作源、无核实拒、cross_check_v45
  只差可见性、账龄 report_due 面标、单件
  accept_with_flaw 草案、单件 accept 拒、全齐 accept
  草案、已销账拒/reject 许、reject 草案点名、角色/
  未知动作/now 必注入、intake 草案 blocked、角色/
  凭证扫描）。
- `manifest.json` 19,093B `245329ae…`（92 件逐件
  字节+sha256 实算，增 acceptance_closure_surface_v6
  标，alignment_decision 仍 null）。
- `demo-output.json` 7,248B `cb161368…`（真账本
  只读实跑）。

真跑（2026-12-21 02:58:59+08:00，本地账本当日
mesh 22 封只读，CMD16/LIUDI6＝心跳4+实质2，无新
LIUDI）：verdict=待补，queue_ids=[]，九敲
CMD008–016 逐封 knock_never_acceptance_source、
CMD016 beyond_queue_scope clears_nothing、
CMD015/016 beyond_draft_gate_scope、
beyond_acceptance_scope=[]、四心跳逐封排除；队列
空置 147.7 分钟档 report_due 只标面，距九敲末敲
CMD016 13.6 分钟（距八敲末敲 34.1 分钟并排照记），
末次心跳 LIUDI006（01:41:24）在九敲末敲之前
heartbeat_after_last_knock=false；decision accept
拒 incomplete_missing 三项点名
（guard_v8/wake_v9/cmd006 均 no_receipt），verified
三项皆空；contrast=contrast_flaw_open，diff
matched 11/missing_all 5，chain_ok=true；两案草案
均 blocked_pending_receipts；cross_check_v45 只差
knock_visibility_v6_only、aligned_with_v45=true。
实质静默自 LIUDI003（00:30:47）至 02:59 约 148
分钟，已过 40 分钟上报线、偏差入晨间包；心跳曾在
推不冒充整席失联，CMD007 装席回执仍待，验收面
扩围过不冒充真回执到齐，也不等于未开工。

边界：样机未入账本、未发信，入仓发信由指挥官亲手
走流水；生产仍 v6 流水（99068462/34/34），回滚留
v6，唤醒仍 2 分钟轮询不冒充真实时；夜里照白天干、
优化不回退照记，头像恢复自述待亲眼实证；脑登记待
embedding，判定 2026-12-25；通话 OFF_RESERVED，
零 D1、零新凭证、不发信不 push。本线已空，可立刻
补位。
