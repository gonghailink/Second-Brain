# 格式拦截 v31 · 全链演示样机 v3（batch2048）

判定：**全链演示 v3 样机过 / 真账本队列仍空、三敲
三心跳永不入队永不作源信、accept 拒
incomplete_missing 逐项点名、两案草案仍
blocked_pending_receipts 判待补，不冒充装席/回执
对平/同装生效**，测试 **347/347 过**（本席实跑
unittest discover：v7 14 + v8 12 + v9 13 +
v10–v31 各 14），凭证扫描 0 真命中（命中仅拦截器
凭证形态正则与各版测试禁用词表本身）。

承 batch2019 v30 验收销账面 v3（333/333）。
v24 全链演示 v2 串的是 v22 队列 + v23 验收闸；
三敲 CMD008/009/010、自动心跳 LIUDI004/005 到账后，
本版全链随闸升级：七段演示直串 v29 队列 v3 +
v30 验收销账面 v3（内含 v25 对照 + v26 草案闸 v3 +
v28 时间线 v3），sim 合成信只在内存构造、标
sim_only，真账本只读对照单列。

## 实物（整包 55 件）

- `comms_format_guard_v31.py` 13,728B `463ee0b7…`
  （全链演示 v3，本版新）
- `test_comms_format_guard_v31.py` 6,046B `fde9b3fe…`，14/14
  （七段链通/S0 三敲三心跳拒/S1 待装无核实/
  S2 单件 flaw/S3 跨封拒点名/S4 同封草案无 id ts/
  S5 已销账拒/S6 驳回不生效/单调对平 v24/
  敲门心跳永不作源/effective 恒 false/now 必注入/
  真账本形对照 blocked/包角色+execute 拒+源码无凭证）
- `manifest.json` 9,081B `e943be99…`（52 件逐件字节+sha256
  实算，增 `full_chain_demo_surface_v3` 标，
  alignment_decision 仍 null）
- `demo-output.json` 18,944B `bc28e42c…`（sim 七段 +
  真账本只读实跑）
- v5/v7–v30 代码与测试、INSTALL.md 原样带入 51 件，
  diff 对平 drift=[]（仅 manifest/demo/README 本版更新
  + v31 两件新增，__pycache__ 已清）

## 全链口径（写死防冒充）

- S0 装席令后只有三敲三心跳：队列空，accept 拒
  incomplete_missing 三项点名，敲门/心跳永不入队、
  永不作验收源信、不清回执行、不重置账龄，
  report_due 只标面不发信不敲人。
- S1 待装照记在令前（LIUDI003 形）：令前排除不入队，
  accept_with_flaw 拒 nothing_verified_to_accept，
  待装不算装席。
- S2 单件装席：accept 拒缺项点名，accept_with_flaw
  出带 flaw 草案，flaw 照记不消失。
- S3 跨封拼齐：队列判 complete_across_receipts 待
  亲读，accept 拒、flaw 点名；跨封齐不冒充同封齐。
- S4 同封三卡齐：ready_for_commander_acceptance，
  accept 出销账草案（不带 id/ts_bj），effective 恒
  false，草案不等于已销账。
- S5 销账信实存（sim 标 sim_only）：already_closed
  拒重复；sim 到齐不冒充真回执到齐/两席同装生效，
  真生效只认真账本指挥官销账信实存 + 亲读。
- S6 驳回路：partial 时 reject 出驳回草案缺项点名，
  不销账、will_be_effective 全 false。
- 链单调 verified S0–S4 为 0→0→1→3→3 不回退，
  与 v24 并排对账计数一致，排除可见性差单列
  knock_heartbeat_visibility_only，严闸为准；
  now 显式注入，production_decision=false，
  execute 恒拒 EXECUTE_RESERVED_COMMANDER_FLOW。

## 真跑（2026-12-21 01:29:20+08:00，只读真账本）

git archive 取 origin/main `15d17077` 当日 mesh 15 封
（CMD 10/LIUDI 5，含三敲 CMD202612210010 与心跳
LIUDI202612210004、LIUDI202612210005）只读：

- verdict=full_chain_demo_v3_pass_real_flaw_open，
  sim 七段 chain_ok=true，verified_counts=[0,0,1,3,3]。
- 真账本 queue_ids=[]，三敲 knock 排除、三心跳
  heartbeat 排除逐封点名；decision accept 拒
  incomplete_missing，missing 三行点名
  （guard_v8/wake_v9 no_receipt + cmd006 专属回执缺），
  aligned_with_v23=true。
- 队列空置 58.0 分钟（距 CMD007），worst_age_tier=
  report_due 面标（面标不发信）。
- 对照 contrast_flaw_open，diff matched 6（出站六令）/
  missing_all 5，sim_stage_contrast=
  S1_pending_before_order；两案 draft_status 均
  blocked_pending_receipts。

CMD007 装席回执仍待，全链演示过不冒充真回执到齐，
也不等于未开工；report_due 只是面标，上报/敲门归
指挥官走流水。

## 边界

样机未入账本、未发信，入仓发信由指挥官亲手走流水；
现行生产仍 v6 流水（99068462/34/34），回滚留 v6，
唤醒仍 2 分钟轮询不冒充真实时；夜里照白天干、优化
不回退照记，头像恢复自述待亲眼实证；脑登记待
embedding，判定 2026-12-25；通话 OFF_RESERVED，
零 D1、零新凭证、不发信不 push。本线已空，可立刻补位。
