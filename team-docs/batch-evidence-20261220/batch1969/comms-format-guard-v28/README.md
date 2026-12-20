# 格式拦截 v28 · 待装时间线面样机 v3（batch1969）

判定：**时间线面 v3 样机过 / 真账本待装账龄已入
report_due 面标、两案草案仍 blocked_pending_receipts
判待补，不冒充装席/回执对平/同装生效**，测试
**305/305 过**（本席实跑 unittest discover：v7 14 +
v8 12 + v9 13 + v10–v28 各 14），凭证扫描 0 真命中
（命中仅拦截器凭证形态正则与各版测试禁用词表本身）。

承 batch1950 v27 装席演练面 v3（291/291）。v21 待装
时间线 v2 喂 v18 对照 + v19 草案闸，且敲门/心跳不入链；
CMD008 敲门、CMD009 二敲、LIUDI004 自动心跳到账后，
本版时间线随闸升级：直喂 v25 队列对照 + v26 草案闸 v3，
敲门/心跳入链只作可见非清项事件。

## 实物（整包 49 件）

- `comms_format_guard_v28.py` 10,055B `c9fee82b…`
  （待装时间线面 v3，本版新）
- `test_comms_format_guard_v28.py` 8,198B `33c9fa16…`，14/14
  （待装+令+两敲+心跳时间线/敲门不清项不重置/
  心跳非回执不重置/账龄三档面标/cross_check_v21
  可见性成因/令单独非回执/真回执取代待装/销账闭合/
  已装后待装回退冲突/声称缺数不 verified/演练拒/
  now 必注入+未知件拒/intake 草案 blocked/包角色+
  execute 拒+源码无凭证）
- `manifest.json` 8,038B `965fb633…`（46 件逐件字节+sha256
  实算，增 `pending_install_timeline_surface_v3` 标，
  alignment_decision 仍 null）
- `demo-output.json` 7,717B `2c6a6011…`（真账本只读实跑）
- v5/v7–v27 代码与测试、INSTALL.md 原样带入 44 件，
  diff 对平 drift=[]（仅 manifest/demo/README 本版更新
  + v28 两件新增，__pycache__ 已清）

## 时间线口径（写死防冒充）

- 事件链：pending_ack（LIUDI003 形）→ install_ordered
  （CMD007，命令非回执不清项）→ knock_ordered
  （CMD008/009，命令非回执、不清回执行、不重置账龄，
  只记 last_knock 与距上敲分钟数）→ heartbeat_seen
  （自动心跳只证存活、非回执、不重置账龄、不销敲门）
  → installed_verified（v15 三数对平）→ closed
  （指挥官销账信 reply 装席源信）。
- 状态机与账龄照 v21 不改判：waiting <10 分 /
  knock_due >=10 分 / report_due >=40 分；面标不发信
  不敲人，敲不敲归指挥官走流水。now 显式注入。
- 与 v21 并排对账 cross_check_v21：状态/账龄一致才
  对平，事件数差单列 knock_heartbeat_visibility_only
  成因，不把可见性差冒充冲突。
- intake 直喂 v25 队列对照 + v26 草案闸 v3（出站六令
  含两敲、令前待装判 missing_all）：待装行在，两案
  草案恒 blocked_pending_receipts 逐行点名判待补；
  时间线全齐也只待指挥官亲读销账。
- 真回执取代待装、已装后再待装判 regression 待亲读、
  同封待装+已装判 conflict、演练回执 drill_not_ledger
  拒，皆照 v21/v14/v15 不放松；production_decision
  恒 false，execute/enable 恒拒。

## 真跑（2026-12-21 01:11:53+08:00，只读真账本）

git archive 取 origin/main `fe7c8c10` 当日 mesh 13 封
（CMD 9/LIUDI 4，含心跳 LIUDI20261221001 与
LIUDI202612210004）只读：

- verdict=待补，两件均 install_ordered_waiting_receipt，
  pending_since 00:29:16、order_since 00:31:17，
  账龄 40.6 分钟入 report_due 面标（面标不发信）。
- knock_ids=[CMD008, CMD009]，距上敲 17.9 分钟；
  heartbeat_ids=[LIUDI20261221001, LIUDI202612210004]，
  心跳/敲门均不清项不重置账龄。
- 对照 contrast_flaw_open，diff matched 6（出站六令）/
  missing_all 5，queue_ids=[]，
  sim_stage_contrast=S1_pending_before_order；
  cross_check_v21 两件均 visibility_only（v21 事件 3 →
  v28 事件 7），状态/账龄对平。
- 两案 draft_status 均 blocked_pending_receipts，problems
  逐行点名 guard_v8/wake_v9/cmd006 missing_all
  （no_receipt_after_order）。

CMD007 装席回执仍待，时间线面过不冒充真回执到齐，
也不等于未开工；report_due 只是面标，上报/敲门归
指挥官走流水。

## 边界

样机未入账本、未发信，入仓发信由指挥官亲手走流水；
现行生产仍 v6 流水（99068462/34/34），回滚留 v6，
唤醒仍 2 分钟轮询不冒充真实时；夜里照白天干、优化
不回退照记，头像恢复自述待亲眼实证；脑登记待
embedding，判定 2026-12-25；通话 OFF_RESERVED，
零 D1、零新凭证、不发信不 push。本线已空，可立刻补位。
