# 格式拦截 v58 · 销账面样机 v7（batch2595）

判定：**销账面 v7 样机过 / 五行（guard_v8/wake_v9/
cmd006 三回执+流水首封+心跳脚本修复回执）全
not_closable_missing_receipt、closable 0、closed
恒 0、真销账拒收 closure_refused_incomplete、
CMD018 裁定信点名 ruling_never_closure_source
只销 CMD013/014 两敲门不清销账行、十敲行表
（013/014 closed_by_ruling、015/016/017 open、
008-012 裁定已答不是回执）、六心跳逐封点名
永不作销账源（含裁定后新到 LIUDI008）、
LIUDI007 历史实质版 clears_closure_rows 恒空、
与 v57 验收面 cross_check 对平、真账本 diff
matched 14/missing_all 5 判待补，不冒充装席/
回执对平/同装生效**。测试 **726/726 过**（本席
实跑 unittest discover 26.0s：v57 整包 710 +
v58 新增 16/16；TMPDIR 设包外工作区实跑），
凭证扫描 0 真命中（命中仅禁用词表本身）。

承 batch2571 v57 验收面 v7 整包（710/710）。新
实况：指挥官 CMD202612210018（ts 03:19:37，
1,580B，提交 `5f78e3cf`）亲读 LIUDI007 两版
裁定——实质版（`f80e60c6`）以 git 历史为准有效
不用重发、CMD013/014 敲门销账、心跳同号覆盖是
偏差须修脚本（取号前查同号已存在就跳号）、装席
不用等裁定现在就装；03:31:35 六弟自动心跳
LIUDI202612210008 新到（提交 `f0518954`，当日
mesh 26 件 CMD18/LIUDI8＝心跳6+实质2），仍是
心跳不是回执。本版销账面 v7 把裁定后的销账
口径写死：五行只认 v57 accepted 才 closable，
missing/candidate_unread 逐行 not_closable；
本面永不自行销账，五行全 accepted 也只到
ready_for_commander_closure，销账生效只认指挥官
亲手走流水的销账信；CMD018 只销明写两敲门；
六心跳逐封点名，心跳裁定后新到也只证活着、
不清行不销敲门不重置账龄；CMD019/LIUDI009 起
beyond_closure_scope 点名 clears_nothing；三数
实数照记（guard `31b23c93`/14-14/首封 id、wake
`abcb81dd`/13-13/冷60相位）。

实物（整包 107 件，承 v57 整包 diff 仅 manifest/
demo/README 更新 + v58 两件新增，__pycache__ 已清）：

- `comms_format_guard_v58.py` 11,564B `f967db37…`：
  销账五行逐行判定、十敲行表、裁定/心跳永不作
  销账源逐封点名、覆盖事件承 v57、与 v57 验收面
  cross_check_v57 严闸为准；now 必注入、只读、
  production_decision=false、execute 恒拒。
- `test_comms_format_guard_v58.py` 8,017B
  `04efa49c…`，16/16（五行全不可销/拒收/CMD018
  永不作源/敲门行表闭开/六心跳永不作源/LIUDI008
  清空无/历史版清行恒空/beyond 点名/亲读 id 单独
  不销账/cross_check 对平/三数照记/now 必注入/
  from_ledger 临时账本/hash 确定性/角色标/执行
  拒+源码无凭证）。
- `manifest.json` 21,525B `cee15975…`（104 件逐件
  字节+sha256 实算 mismatch=[]，增
  closure_surface_v7 标，alignment_decision
  仍 null）；`demo-output.json` 26,094B
  `ef236b19…`（真账本只读实跑）。

真跑（2026-12-21 03:34:00+08:00 注入，git
archive 取 origin/main `695fb955` 当日 mesh 26
封只读，CMD18/LIUDI8＝心跳6+实质2，LIUDI007
实质版自历史提交 `f80e60c6` 注入，指挥官亲读
id 注入 LIUDI007+CMD018）：verdict=待补，
closure_status=closure_refused_incomplete，
五行全 not_closable_missing_receipt 逐行点名，
closable 0、closed_card_count=0；
knocks_closed_by_ruling=CMD013/CMD014，
knocks_open=CMD015/CMD016/CMD017；
ruling_never_closure_source=[CMD018]、
ruling_clears_closure_rows=[]，六心跳逐封排除
（LIUDI001/004/005/006/007 HEAD 版/008），
latest_heartbeat_named=LIUDI008（按 ts 取，
首跑按文件序误取三位号已修），
beyond_closure_scope=[]；overwrite_events 一封
LIUDI007 点名齐全，
history_substantive_clears_closure_rows=[]；
acceptance_status_v57=acceptance_refused_
incomplete、accepted 0，install_status_v56=
blocked_pending_receipts、pending 六项，
contrast=contrast_flaw_open，diff matched 14/
missing_all 5，cross_check_v57=[] 对平，
effective=false。LIUDI008 心跳新到不改变任何
一行：回执到不等于装席，心跳到更不等于回执。
实质静默自 LIUDI003（00:30:47）至 LIUDI007
实质版推仓 03:15:35 约 165 分钟，已过 40 分钟
上报线、偏差入晨间包；CMD018 后装席三数+首封
+心跳脚本修复回执仍待，销账面扩围过不冒充真
回执到齐，也不等于未开工。

边界：样机未入账本、未发信，入仓发信由指挥官亲手
走流水；生产仍 v6 流水（99068462/34/34），回滚留
v6，唤醒仍 2 分钟轮询不冒充真实时；夜里照白天干、
优化不回退照记，头像恢复自述待亲眼实证；脑登记待
embedding，判定 2026-12-25；通话 OFF_RESERVED，
零 D1、零新凭证、不发信不 push。本线已空，可立刻
补位。
