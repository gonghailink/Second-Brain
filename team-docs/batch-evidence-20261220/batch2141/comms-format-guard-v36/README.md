# 格式拦截 v36 · 装席回执队列面样机 v4（batch2141）

判定：**队列面 v4 样机过 / 真账本队列空、四敲四心跳
逐封排除点名、空置 report_due 面标、两案草案仍
blocked_pending_receipts 判待补，不冒充装席/回执对平/
同装生效**，测试 **417/417 过**（本席实跑 unittest
discover：v7 14 + v8 12 + v9 13 + v10–v36 各 14；
batch2100 v34 装席演练并行件本版补入整包），凭证扫描
0 真命中（命中仅各版测试禁用词表正则本身）。

承 batch2119 v35 待装时间线 v4（389/389）。v29 队列
v3 只认 CMD008/009/010 三敲、喂 v28 时间线 + v25
对照 + v26 草案闸；CMD011 四敲、LIUDI006 自动心跳
到账后，本版队列随闸升级：排除点名扩到四敲，intake
直喂 v35 时间线 v4 + v32 对照 v4 + v33 草案闸 v4。

## 实物（整包 65 件）

- `comms_format_guard_v36.py` 9,049B `6c5b2a61…`
  （装席回执队列面 v4，本版新）
- `test_comms_format_guard_v36.py` 7,858B `0e5ccf82…`，14/14
  （空队列四敲四心跳排除/敲门排除点名不清项不重置/
  令前待装排除/队列账龄 report_due 面标/
  cross_check_v29 可见性成因/同封齐 ready 不生效/
  跨封拼齐 flaw 点名/部分最优缺项点名/
  声称缺数不 verified/演练回执与演练敲门拒/
  重复 id keep_both/now 必注入/intake 草案 blocked/
  包角色+execute 拒+源码无凭证）
- `manifest.json` 12,846B `3f42d72f…`（62 件逐件字节+
  sha256 实算，增 `install_drill_surface_v4` 与
  `install_receipt_queue_surface_v4` 标，
  alignment_decision 仍 null）
- `demo-output.json` 6,557B `150650ea…`（真账本只读实跑）
- v5/v7–v35 代码与测试、INSTALL.md 原样带入 61 件
  （含 batch2100 v34 两件补入），diff 对平 drift=[]
  （仅 manifest/demo/README 本版更新 + v34/v36 四件
  新增，__pycache__ 已清）

## 队列口径（写死防冒充）

- 入队照 v29/v22 不放松：只认装席令（CMD007）之后
  六弟实质信；令前待装照记不入队，心跳永不入队，
  演练回执 drill_not_ledger_refused 不入队，重复 id
  keep_both 不自动合并。
- 四敲（CMD008/009/010/011）全是命令不是回执，单列
  knock_not_receipt_never_queued，只清出站行、永不清
  回执行、不重置队列账龄；心跳单列
  heartbeat_never_queued，永不算回执。
- 与 v29 并排对账 cross_check_v29：队列/判定/缺项
  一致才对平，排除可见性差（CMD011 改名）单列
  knock_exclusion_visibility_v4_only，不冒充判定变化。
- 队列账龄面标照 v29（距令/距末封入队/空置分钟），
  账龄档与敲门/心跳计数直取 v35 时间线 v4，只标面
  不发信不敲人。
- 不拼凑：三卡 complete 须同封才判
  ready_for_commander_acceptance；跨封拼齐单列 flaw
  待指挥官亲读，不自动验收；队列面 effective 恒
  false，intake 只随 v35 时间线 closed 翻。
- now 显式注入；production_decision=false，
  execute/enable 恒拒。

## 真跑（2026-12-21 01:44:00+08:00，只读真账本）

git archive 取 origin/main `5d2b632a` 当日 mesh 17 封
（CMD 11/LIUDI 6＝心跳 4+实质 2，含新到 LIUDI006
自动心跳 01:41:24——只证存活，非实质回执、不清项）
只读：

- verdict=待补，effective=false，chain_ok=true；
  queue_ids=[]，四敲逐封
  knock_not_receipt_never_queued 排除，四心跳
  heartbeat_never_queued 排除，令前待装两封
  before_install_order 排除。
- 队列空置 72.7 分钟（距装席令 CMD007 00:31:17），
  worst_age_tier=report_due 只标面；knock_count=4、
  heartbeat_count=4，距末敲 CMD011 11.1 分钟。
- cross_check_v29 仅 CMD011 改名可见性成因，
  queue_aligned_with_v29=true；missing 逐行点名
  guard_v8/wake_v9 no_receipt + cmd006 专属回执缺。
- 对照 contrast_flaw_open，diff matched 7（出站七令）/
  missing_all 5，sim_stage_contrast=
  S1_pending_before_order；两案 draft_status 均
  blocked_pending_receipts。

CMD007 装席回执仍待，队列面过不冒充真回执到齐，
也不等于未开工。

## 边界

样机未入账本、未发信，入仓发信由指挥官亲手走流水；
生产仍 v6 流水（send_flow 99068462/34/34），回滚留
v6，唤醒仍 2 分钟轮询不冒充真实时；夜里照白天干、
优化不回退照记，头像恢复自述待亲眼实证；脑登记待
embedding，判定 2026-12-25；通话 OFF_RESERVED，
零 D1、零新凭证、不发信不 push。本线已空，可立刻补位。
