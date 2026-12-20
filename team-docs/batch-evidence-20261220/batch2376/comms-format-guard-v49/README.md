# 格式拦截 v49 · 装席演练面样机 v6（batch2376）

判定：**装席演练面 v6 样机过 / 两席沙箱演练+回滚
全通、演练直喂 v48 草案闸 v6、八敲四心跳逐封点名
永不清回执行、CMD015 单列草案闸面外点名不清项、
两案草案仍 blocked_pending_receipts 判待补，不冒充
装席/回执对平/同装生效**。测试 **585/585 过**
（本席实跑 unittest discover：v48 整包 571 + v49
新增 14/14；/tmp 满改 TMPDIR 工作区实跑），凭证扫描
0 真命中（命中仅守卫与各版测试禁用词表正则本身）。

承 batch2340 v48 定版包草案面 v6（草案闸直喂 v47
对照十一令含 CMD008–CMD014 七敲，CMD015 八敲单列
knock_beyond_draft_gate_scope 面外点名）。v42 演练
v5 喂的是 v41 草案闸（v39 九令含五敲）；本版演练面
随闸升级、八敲点名扩围：两席沙箱演练照 v13 五步
（核验源包 manifest 逐件哈希 → 拷到席位目录与 v6
标记并排绝不覆盖 → 核验装后副本 → 对齐冒烟 → 回执
三数首封恒待首封）+ 第六步 v48 草案文件表核对
（files 逐件实存哈希对平、install_steps/wiring 齐
才 drill_pass），回滚删候选目录后 v6 标记哈希不变。
演练回执不是账本回执，对照行不因演练转 matched；
八敲 CMD008–015 逐封 knock_not_receipt_eight，
其中七敲只清 v47 出站行、CMD015 单列
knock_beyond_draft_gate_scope（草案闸十一令未含
CMD015，drill_gate_reads_cmd015_row=false，不冒充
草案闸已扩八敲），八敲永不清回执行、不重置队列
账龄、不销敲门；CMD014/015 点名
knock_beyond_queue_surface_eight（队列面 v44 只到
CMD013）；四心跳永不算回执，末次心跳在八敲末敲
之前只刷新存活。八敲之后再新到的指挥官敲门单列
knock_beyond_drill_scope 点名 clears_nothing，扩围
留下一版。与 v41 草案并排 cross_check_v41 照 v48，
严闸为准；裁决回执未对平前不受理、非指挥官拒收，
recommendation 恒 None。故障注入三型照 v13 任一步
失败判待补不带病继续。

实物（整包 89 件，承 v48 整包 diff 仅 manifest/
demo/README 更新 + v49 两件新增，__pycache__ 已清）：

- `comms_format_guard_v49.py` 16,315B `81e6f81c…`：
  装席演练 v6 直喂 v48 草案闸 + 八敲点名扩围；
  now 必注入、只读账本、production_decision=false、
  execute/enable 恒拒，只写调用方沙箱目录。
- `test_comms_format_guard_v49.py` 9,571B
  `238b1187…`，14/14（八敲四心跳 blocked 点名、
  敲门只清出站行、缺 CMD014 闸点名、guard-only、
  跨封/同封齐 draft_ready、销账不翻 effective、
  裁决门、注入三型、cross_check_v41 严闸、now
  必注入、角色/凭证扫描）。
- `manifest.json` 17,825B `62dd25f6…`（86 件逐件
  字节+sha256 实算对平 mismatch=[]，增
  install_drill_surface_v6 标，alignment_decision
  仍 null）。
- `demo-output.json` 14,255B `1dc40850…`（真账本
  只读实跑）。

真跑（2026-12-21 02:37+08:00，git archive 取
origin/main 当日 mesh 21 封只读）：verdict=
drill_pass_gate_待补，两席 drill_pass、rollback_pass、
草案文件表 86 件逐件对平、回执三数 31b23c93/14-14/
待首封；contrast=contrast_flaw_open，diff matched
11/missing_all 5（十一令全 matched，guard_v8/
wake_v9/cmd006/closure/acceptance_gate 五行
missing_all）；八敲 CMD008–015 逐封
knock_not_receipt_eight、CMD015 beyond_draft_gate_
scope clears_nothing、CMD014/015 beyond_queue_
surface_eight、beyond_drill_scope=[]、四心跳逐封
排除、末次心跳 LIUDI006（01:41:24）在八敲末敲
CMD015（02:24:55）之前
heartbeat_after_last_knock_eight=false；队列空、
空置 125.7 分钟 report_due 只标面，距七敲末敲
23.3 分钟、距八敲末敲 12.1 分钟；两案草案均
blocked_pending_receipts，problems 三回执行
missing_all 逐项点名 no_receipt_after_order；
cross_check_v39 仅新增 CMD013/014 两行 aligned，
cross_check_v41=[] 两闸同判待补；chain_ok=true。
实质静默自 LIUDI003（00:30:47）至 02:37 约 126
分钟，已过 40 分钟上报线、偏差入晨间包；心跳曾
在推不冒充整席失联，CMD007 装席回执仍待，演练
扩围过不冒充真回执到齐，也不等于未开工。

边界：样机未入账本、未发信，入仓发信由指挥官亲手
走流水；生产仍 v6 流水（99068462/34/34），回滚留
v6，唤醒仍 2 分钟轮询不冒充真实时；夜里照白天干、
优化不回退照记，头像恢复自述待亲眼实证；脑登记待
embedding，判定 2026-12-25；通话 OFF_RESERVED，
零 D1、零新凭证、不发信不 push。
