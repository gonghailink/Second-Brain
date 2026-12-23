# 格式拦截 v29 · 装席回执队列面样机 v3（batch1995）

判定：**回执队列面 v3 样机过 / 真账本队列仍空、三敲
三心跳排除点名、两案草案仍 blocked_pending_receipts
判待补，不冒充装席/回执对平/同装生效**，测试
**319/319 过**（本席实跑 unittest discover：v7 14 +
v8 12 + v9 13 + v10–v29 各 14），凭证扫描 0 真命中
（命中仅拦截器凭证形态正则与各版测试禁用词表本身）。

承 batch1969 v28 待装时间线面 v3（305/305）。v22 回执
队列 v2 喂 v21 时间线 + v18 对照 + v19 草案闸，敲门信
只笼统判 not_liudi；CMD008/009/010 三敲、LIUDI004/005
自动心跳到账后，本版队列随闸升级：直喂 v28 时间线 v3
+ v25 对照 v2 + v26 草案闸 v3。

## 实物（整包 51 件）

- `comms_format_guard_v29.py` 8,839B `ce1035d7…`
  （装席回执队列面 v3，本版新）
- `test_comms_format_guard_v29.py` 7,176B `3d41409b…`，14/14
  （空队列三敲三心跳排除/敲门排除点名不清项不重置/
  令前待装排除/队列账龄 report_due 面标/cross_check_v22
  可见性成因/同封齐 ready 不 effective/跨封拼齐 flaw/
  单件最优缺项点名/声称缺数不 verified/演练拒/
  重复 id keep_both/now 必注入/intake 草案 blocked/
  包角色+execute 拒+源码无凭证）
- `manifest.json` 8,388B `206cf927…`（48 件逐件字节+sha256
  实算，增 `install_receipt_queue_surface_v3` 标，
  alignment_decision 仍 null）
- `demo-output.json` 5,766B `8bdb9191…`（真账本只读实跑）
- v5/v7–v28 代码与测试、INSTALL.md 原样带入 46 件，
  diff 对平 drift=[]（仅 manifest/demo/README 本版更新
  + v29 两件新增，__pycache__ 已清）

## 队列口径（写死防冒充）

- 入队照 v22 不放松：只认装席令 CMD007 之后六弟实质
  信；令前待装照记不入队，心跳永不入队，演练回执
  drill_not_ledger_refused 不入队，重复 id keep_both
  不自动合并。
- 排除点名升级：CMD008/009/010 三敲单列
  knock_not_receipt_never_queued（命令非回执、不清回执
  行、不重置队列账龄），心跳单列 heartbeat_never_queued；
  与 v22 并排对账 cross_check_v22，队列/逐卡最优/同封
  跨封判定一致才对平，排除可见性差单列成因。
- 队列账龄面标：距装席令/距末封入队/队列空置分钟数，
  账龄档直取 v28 时间线 v3（waiting/knock_due/
  report_due）；面标不发信不敲人，敲不敲归指挥官走
  流水。now 显式注入。
- 不拼凑照 v22：三卡 complete 须同封才判
  ready_for_commander_acceptance；跨封拼齐单列
  complete_across_receipts_pending_commander_read，
  flaw 照记待指挥官亲读；队列齐也只待指挥官亲读
  销账，effective 只随销账信实存翻，队列面恒不翻。
- intake 直喂 v25 队列对照 + v26 草案闸 v3 + v28
  时间线 v3：回执行未清，两案草案恒
  blocked_pending_receipts 逐行点名判待补；
  production_decision 恒 false，execute/enable 恒拒。

## 真跑（2026-12-21 01:18:29+08:00，只读真账本）

git archive 取 origin/main `e4d8fa8d` 当日 mesh 15 封
（CMD 10/LIUDI 5，含三敲 CMD202612210010 与心跳
LIUDI202612210004、LIUDI202612210005）只读：

- verdict=待补，queue_ids=[]，missing 三行点名
  （guard_v8/wake_v9 no_receipt + cmd006 专属回执缺）。
- 排除点名：三敲 knock_not_receipt_never_queued、
  三心跳 heartbeat_never_queued、令前两封
  before_install_order；cross_check_v22 仅
  knock_exclusion_visibility_only，队列与 v22 对平。
- 队列空置 47.2 分钟（距 CMD007），worst_age_tier=
  report_due 面标（面标不发信）。
- 对照 contrast_flaw_open，diff matched 6（出站六令）/
  missing_all 5，sim_stage_contrast=
  S1_pending_before_order；两案 draft_status 均
  blocked_pending_receipts，problems 逐行点名
  guard_v8/wake_v9/cmd006 missing_all
  （no_receipt_after_order）。

CMD007 装席回执仍待，队列面过不冒充真回执到齐，
也不等于未开工；report_due 只是面标，上报/敲门归
指挥官走流水。

## 边界

样机未入账本、未发信，入仓发信由指挥官亲手走流水；
现行生产仍 v6 流水（99068462/34/34），回滚留 v6，
唤醒仍 2 分钟轮询不冒充真实时；夜里照白天干、优化
不回退照记，头像恢复自述待亲眼实证；脑登记待
embedding，判定 2026-12-25；通话 OFF_RESERVED，
零 D1、零新凭证、不发信不 push。本线已空，可立刻补位。
