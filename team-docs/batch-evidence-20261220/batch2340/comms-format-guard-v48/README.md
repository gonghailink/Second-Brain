# 格式拦截 v48 · 定版包草案面样机 v6（batch2340）

判定：**定版包草案面 v6 样机过 / 草案闸直喂 v47 对照
十一令、七敲四心跳逐封点名永不清回执行、两案草案仍
blocked_pending_receipts 判待补，施工中新到 CMD015
八敲单列面外点名不清项，不冒充装席/回执对平/同装
生效**。测试 **571/571 过**（本席实跑 unittest
discover：v46 整包 543 + v47 新增 14/14 + v48 新增
14/14；/tmp 满改 TMPDIR 工作区实跑），凭证扫描
0 真命中（命中仅守卫与各版测试禁用词表正则本身）。

承 batch2328 v47 真账本对照面 v6（任务口径定版包
草案样机 v5 系列七敲扩围，本面承 v41 草案闸 v5 续版
为 v6，不与 v41 同名冒充；同步时 v47 代码/测试已
定稿、README 仍为 v46 副本未定稿，本包只同步其
代码+测试两件并在整包内实跑对平，不冒充 v47 已
交付）。v41 草案闸只读 v39 九令到 CMD012，v47
对照已扩十一令并照记旧闸不读 CMD013/014 行；本版
草案闸直喂 v47：出站十一令（含 CMD008–CMD014
七敲）+ guard_v8/wake_v9/cmd006 三回执行全 matched
才 draft_ready，七敲只清出站行、永不清回执行/不
重置账龄/不销敲门，心跳与令前待装永不算回执。
七敲 knock_not_receipt 逐封点名，CMD014 单列
knock_beyond_queue_surface（队列面 v44 只到六敲），
draft_gate_reads_cmd013_cmd014_rows=true。与 v41
并排 cross_check_v41：缺 CMD013/014 行时 v41 可
ready、v48 判待补，成因
contrast_v6_stricter_cmd013_cmd014_queue_v5，严闸
为准。验收/销账行只照记，草案 effective 恒 false；
对齐两案 recommendation 恒 None，裁决只认指挥官
且回执未对平前不受理。施工中新到 CMD015 八敲
（2026-12-21 02:24:55，双信号静默约 43 分钟/实质
信约 114 分钟，提交 f6ff842c）单列
knock_beyond_draft_gate_scope 点名照记
clears_nothing=true，八敲扩围留下一版。

实物（整包 87 件，承 v46 整包 + v47/v48 四件新增，
manifest/demo/README 更新，__pycache__ 已清）：

- `comms_format_guard_v48.py` 14,885B `475521c6…`：
  草案闸 v6 直喂 v47 对照十一令 + 七敲点名扩围 +
  CMD015 面外点名；now 必注入、只读、
  production_decision=false、execute/enable 恒拒。
- `test_comms_format_guard_v48.py` 11,246B
  `bfa12ce4…`，14/14（十一令闸行、七敲四心跳
  blocked 点名、待装不清项、同封齐 draft_ready、
  销账不翻 effective、裁决门、cross_check_v41
  严闸、now 必注入、真账本形 + CMD015 面外、
  draft_hash 确定性、角色/凭证扫描）。
- `manifest.json` 17,418B `ef2c5c55…`（84 件逐件
  字节+sha256，增 real_ledger_contrast_surface_v6
  与 final_pack_draft_surface_v6 标，
  alignment_decision 仍 null）。
- `demo-output.json` 45,253B `62858ae6…`（真账本
  只读实跑）。

真跑（2026-12-21 02:29+08:00，git archive 取
origin/main 当日 mesh 21 封只读）：verdict=待补，
contrast=contrast_flaw_open，diff matched 11/
missing_all 5（十一令全 matched，guard_v8/wake_v9/
cmd006/closure/acceptance_gate 五行 missing_all）；
七敲 CMD008–014 逐封 knock_not_receipt、CMD014
beyond_queue_surface、四心跳逐封排除、末次心跳
LIUDI006（01:41:24）在末敲之前
heartbeat_after_last_knock=false；CMD015 八敲
beyond_draft_gate_scope 点名不清项；队列空、空置
117.7 分钟 report_due 只标面，距七敲末敲 15.3
分钟；两案草案均 blocked_pending_receipts，
problems 三回执行 missing_all 逐项点名
no_receipt_after_order；cross_check_v39 仅新增
CMD013/014 两行 aligned，cross_check_v41=[] 两闸
同判待补；chain_ok=true。实质静默自 LIUDI003
（00:30:47）至 02:29 约 118 分钟，已过 40 分钟
上报线、偏差入晨间包；心跳曾在推不冒充整席失联，
CMD007 装席回执仍待，草案闸扩围过不冒充真回执
到齐，也不等于未开工。

边界：样机未入账本、未发信，入仓发信由指挥官亲手
走流水；生产仍 v6 流水（99068462/34/34），回滚留
v6，唤醒仍 2 分钟轮询不冒充真实时；夜里照白天干、
优化不回退照记，头像恢复自述待亲眼实证；脑登记待
embedding，判定 2026-12-25；通话 OFF_RESERVED，
零 D1、零新凭证、不发信不 push。
