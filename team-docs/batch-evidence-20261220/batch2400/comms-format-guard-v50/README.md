# 格式拦截 v50 · 待装时间线面样机 v6（batch2400）

判定：**待装时间线面 v6 样机过 / 时间线直喂 v47
对照 v6 + v48 草案闸 v6、八敲四心跳逐封点名永不
清回执行、CMD015 单列草案闸面外点名不清项、两案
草案仍 blocked_pending_receipts 判待补，不冒充
装席/回执对平/同装生效**。测试 **600/600 过**
（本席实跑 unittest discover：v49 整包 585 + v50
新增 15/15；/tmp 满改 TMPDIR 工作区实跑），凭证扫描
0 真命中（命中仅守卫与各版测试禁用词表正则本身）。

承 batch2376 v49 装席演练面 v6 整包（585/585）。
v43 待装时间线 v5 只认六敲 CMD008–013、心跳至
LIUDI006，喂 v39 对照 v5 + v41 草案闸 v5；此后
CMD014 七敲、CMD015 八敲到账，v47 对照 v6、v48
草案闸 v6、v49 演练 v6 已备。本版时间线随闸升级、
八敲点名扩围：敲门可见事件扩到八敲 CMD008–015，
心跳含 LIUDI001/004/005/006，敲门/心跳入链只作
可见非清项事件，永不清回执行、不重置账龄、不销
敲门、不算回执；CMD015 单列
knock_beyond_draft_gate_scope（草案闸十一令未含
CMD015，draft_gate_reads_cmd015_row=false，不
冒充草案闸已扩八敲），CMD014/015 点名
knock_beyond_queue_surface_eight（队列面 v44 敲门
表只到 CMD013）；末次心跳在八敲末敲之前只刷新
存活。八敲之后再新到的指挥官敲门单列
knock_beyond_timeline_scope 点名 clears_nothing，
扩围留下一版。状态机与账龄分级照 v43 不改判
（waiting <10 分 / knock_due >=10 分 /
report_due >=40 分，面标不发信不敲人），与 v43
并排 cross_check_v43，事件差只许
knock_visibility_v6_only、状态账龄须对平。intake
直喂 v47 对照 + v48 草案闸 + v49 八敲视图，
两案草案恒 blocked_pending_receipts 判待补；
时间线全齐也只待指挥官亲读销账，effective 恒
false 除非销账信 reply 装席源信实存。

实物（整包 91 件，承 v49 整包 diff 仅 manifest/
demo/README 更新 + v50 两件新增，__pycache__ 已清）：

- `comms_format_guard_v50.py` 13,320B `bf12c178…`：
  待装时间线 v6 直喂 v47/v48 + 八敲点名扩围；
  now 必注入、只读账本、production_decision=false、
  execute/enable 恒拒。
- `test_comms_format_guard_v50.py` 10,375B
  `9cfaa8dc…`，15/15（八敲四心跳待装点名、敲门
  不清项不重置、CMD015 面外/队列面点名、缺
  CMD015 七敲点名、九敲 beyond 不清项、心跳不
  算回执、账龄三档面标、cross_check_v43 只差
  可见性、令 alone 非回执、全回执 supersede、
  销账闭合、回退冲突/声称不全、演练拒收/now
  必注入、intake 草案 blocked、角色/凭证扫描）。
- `manifest.json` 18,253B `908b2141…`（88 件逐件
  字节+sha256 实算对平 mismatch=[]，增
  pending_install_timeline_surface_v6 标，
  alignment_decision 仍 null）。
- `demo-output.json` 16,673B `217f791a…`（真账本
  只读实跑）。

真跑（2026-12-21 02:43+08:00，git archive 取
origin/main 当日 mesh 21 封只读，无新 LIUDI、
无 CMD016）：verdict=待补，两件均
install_ordered_waiting_receipt、账龄 132.0 分钟
档 report_due 只标面；contrast=
contrast_flaw_open，diff matched 11/missing_all 5
（十一令全 matched，guard_v8/wake_v9/cmd006/
closure/acceptance_gate 五行 missing_all）；
八敲 CMD008–015 逐封 knock_not_receipt_eight、
CMD015 beyond_draft_gate_scope clears_nothing、
CMD014/015 beyond_queue_surface_eight、
beyond_timeline_scope=[]、四心跳逐封排除、末次
心跳 LIUDI006（01:41:24）在八敲末敲 CMD015
（02:24:55）之前 heartbeat_after_last_knock_
eight=false；队列空、空置 132.0 分钟，距八敲末敲
18.4 分钟；两案草案均 blocked_pending_receipts，
problems 三回执行 missing_all 逐项点名
no_receipt_after_order；cross_check_v43 只差
knock_visibility_v6_only（事件 13→15）、状态账龄
对平，cross_check_v41=[] 两闸同判待补，
chain_ok=true。实质静默自 LIUDI003（00:30:47）
至 02:43 约 132 分钟，已过 40 分钟上报线、偏差
入晨间包；心跳曾在推不冒充整席失联，CMD007
装席回执仍待，时间线扩围过不冒充真回执到齐，
也不等于未开工。

边界：样机未入账本、未发信，入仓发信由指挥官亲手
走流水；生产仍 v6 流水（99068462/34/34），回滚留
v6，唤醒仍 2 分钟轮询不冒充真实时；夜里照白天干、
优化不回退照记，头像恢复自述待亲眼实证；脑登记待
embedding，判定 2026-12-25；通话 OFF_RESERVED，
零 D1、零新凭证、不发信不 push。
