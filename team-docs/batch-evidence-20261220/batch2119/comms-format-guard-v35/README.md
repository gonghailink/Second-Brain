# 格式拦截 v35 · 待装时间线面样机 v4（batch2119）

判定：**时间线面 v4 样机过 / 真账本四敲三心跳入链只作
可见非清项、账龄 report_due 面标、两案草案仍
blocked_pending_receipts 判待补，不冒充装席/回执对平/
同装生效**，测试 **389/389 过**（本席实跑 unittest
discover：v7 14 + v8 12 + v9 13 + v10–v33 各 14 +
v35 14；v34 装席演练并行在制未定稿，本版以 v33 整包
为底、下版补入，不冒充已承 v34），凭证扫描 0 真命中
（命中仅测试禁用词表正则本身）。

承 batch2078 v33 定版包草案面 v4（375/375）。v28 待装
时间线 v3 只认 CMD008/009 两敲、喂 v25 对照 + v26
草案闸；CMD010 三敲、CMD011 四敲、LIUDI005 自动心跳
到账后，本版时间线随闸升级：敲门可见事件扩到四敲，
intake 直喂 v32 对照 v4 + v33 草案闸 v4。

## 实物（整包 61 件）

- `comms_format_guard_v35.py` 9,893B `cab0fbaa…`
  （待装时间线面 v4，本版新）
- `test_comms_format_guard_v35.py` 8,868B `9727bc9b…`，14/14
  （待装+令+四敲+三心跳时间线/敲门不清项不重置/
  心跳非回执不重置/账龄三档面标/cross_check_v28
  可见性成因/令单独非回执/真回执取代待装/销账闭合/
  已装后待装回退冲突/声称缺数不 verified/演练拒/
  now 必注入+未知件拒/intake 草案 blocked/包角色+
  execute 拒+源码无凭证）
- `manifest.json` 12,018B `38172dbe…`（58 件逐件字节+
  sha256 实算，增 `pending_install_timeline_surface_v4`
  标，alignment_decision 仍 null）
- `demo-output.json` 9,789B `deb7c6d1…`（真账本只读实跑）
- v5/v7–v33 代码与测试、INSTALL.md 原样带入 57 件，
  diff 对平 drift=[]（仅 manifest/demo/README 本版更新
  + v35 两件新增，__pycache__ 已清）

## 时间线口径（写死防冒充）

- 事件链：pending_ack（LIUDI003 形）→ install_ordered
  （CMD007，命令非回执不清项）→ knock_ordered
  （CMD008/009/010/011 四敲，命令非回执、不清回执行、
  不重置账龄，只记 last_knock 与距上敲分钟数）→
  heartbeat_seen（LIUDI001/004/005 自动心跳只证存活、
  非回执、不重置账龄、不销敲门）→ installed_verified
  （v15 三数对平）→ closed（指挥官销账信 reply
  装席源信）。
- 状态机与账龄照 v28/v21 不改判：waiting <10 分 /
  knock_due >=10 分 / report_due >=40 分；面标不发信
  不敲人，敲不敲归指挥官走流水。now 显式注入。
- 与 v28 并排对账 cross_check_v28：状态/账龄一致才
  对平，事件数差单列 knock_visibility_v4_only 成因，
  不把可见性差冒充冲突。
- intake 直喂 v32 队列对照 v4 + v33 草案闸 v4（出站
  七令含三敲、四敲只作非回执排除照记）：待装行在，
  两案草案恒 blocked_pending_receipts 逐行点名判待补；
  时间线全齐也只待指挥官亲读销账。
- 真回执取代待装、已装后再待装判 regression 待亲读、
  同封待装+已装判 conflict、演练回执/演练敲门拒，
  皆照 v28/v21 不放松。

## 真跑（2026-12-21 01:39+08:00，git archive 取
origin/main `4f37de8b` 当日 mesh 16 封 CMD 11/LIUDI 5
只读）

verdict=待补，effective=false；两件均
install_ordered_waiting_receipt、age_tier=report_due
只标面，四敲 CMD008–011 与三心跳 LIUDI001/004/005
逐封入链非清项，距上敲 6.1 分钟；cross_check_v28
两件均 knock_visibility_v4_only（v28 事件 8 → v35
事件 10），state_age_aligned_with_v28=true；对照
contrast_flaw_open，diff matched 7/missing_all 5，
queue_ids=[]，队列空置 67.7 分钟；两案草案均
blocked_pending_receipts。CMD007 装席回执仍待，
时间线面过不冒充真回执到齐，也不等于未开工。

## 边界

样机未入账本、未发信，入仓发信由指挥官亲手走流水；
现行生产仍 v6 流水（99068462/34/34），回滚留 v6，
唤醒仍 2 分钟轮询不冒充真实时；夜里照白天干、优化
不回退照记，头像恢复自述待亲眼实证；脑登记待
embedding，判定 2026-12-25；通话 OFF_RESERVED，
零 D1、零新凭证、不发信不 push。
