# 格式拦截 v32 · 真账本对照面样机 v4（batch2069）

判定：**对照面 v4 样机过 / 真账本 diff matched 7
（七令全实存）missing_all 5、三敲三心跳永不作回执、
两案草案仍 blocked_pending_receipts 判待补，不冒充
装席/回执对平/同装生效**，测试 **361/361 过**
（本席实跑 unittest discover：v7 14 + v8 12 + v9 13 +
v10–v32 各 14），凭证扫描 0 真命中（命中仅测试
禁用词表正则本身）。

承 batch2048 v31 全链演示 v3（347/347）。v25 对照
面 v2 期望表只到 CMD009 二敲、实况源 v22 队列 +
v23 验收闸；CMD010 三敲、自动心跳 LIUDI004/005
到账后，本版对照面随闸升级：期望表补 CMD010，
实况源升 v29 队列 v3 + v30 验收闸，v31 全链
chain_ok 一并带入。

## 实物（整包 57 件）

- `comms_format_guard_v32.py` 12,659B `c443071e…`
  （真账本对照面 v4，本版新）
- `test_comms_format_guard_v32.py` 8,887B `3498a291…`，14/14
  （七令 matched 回执行 missing/CMD010 新行对 v25
  对齐/三敲三心跳永不作回执/令前待装 S1/账龄
  report_due 面标/单件 S2/跨封 S3 闸缺/同封 S4/
  销账实存 S5/外来销账不算装席闭合/重复 id
  keep_both/now 必注入/intake 草案 blocked+chain_ok/
  包角色+execute 拒+源码无凭证）
- `manifest.json` 9,431B `6512be4a…`（54 件逐件字节+sha256
  实算，增 `real_ledger_contrast_surface_v4` 标，
  alignment_decision 仍 null）
- `demo-output.json` 6,692B `11a4942f…`（真账本只读实跑）
- v5/v7–v31 代码与测试、INSTALL.md 原样带入 53 件，
  diff 对平 drift=[]（仅 manifest/demo/README 本版更新
  + v32 两件新增，__pycache__ 已清）

## 对照口径（写死防冒充）

- 期望表派生自已发令七封：CMD003 唤醒 v9 / CMD005
  格式 v8 / CMD006 优化不回退 / CMD007 现在装席 /
  CMD008 敲门 / CMD009 二敲 / CMD010 三敲；回执期望
  guard_v8 三数（31b23c93/14-14/首封 id）、wake_v9
  三数（abcb81dd/13-13/冷60相位）、CMD006 七项
  （优化五项+主席亲自实物字节+头像恢复时刻）、
  指挥官销账信 reply 装席回执源信、验收闸一行。
  三敲全是命令不是回执，实存只清出站行，不清
  任何回执行、不重置队列账龄。
- 实况源 v29 队列 v3 + v30 验收闸：只认装席令后
  六弟实质信，逐卡最优态点名 from_letter；令前
  待装在队列面判 no_receipt、在 v18 全账本面判
  pending_install，差异成因照记 before_install_order，
  不把待装冒充装席。心跳永不算回执，引用期望
  三数不算回执，声称缺/错判 partial 逐项点名，
  冲突判 conflict 待亲读，重复 id keep_both；
  已有销账信 reply 非装席源信不算装席闭合，
  单列 unexpected。
- 与 v25 并排对账 cross_check_v25：同名行 diff
  一致才对平，唯一新增行 order:CMD202612210010
  单列成因 new_order_row_cmd010_named，严闸为准
  不挑松闸；队列账龄直取 v29/v28，只标面不发信
  不敲人。now 显式注入不读系统钟。
- 真账本映射 v31 sim 阶段只作对照标，sim 不冒充
  真况、真况不因映射改判。对照只报 diff：不验收、
  不销账、不翻 effective，production_decision=false，
  execute 恒拒 EXECUTE_RESERVED_COMMANDER_FLOW。

## 真跑（2026-12-21 01:32:00+08:00，只读真账本）

git archive 取 origin/main `db8f0deb` 当日 mesh 15 封
（CMD 10/LIUDI 5，含三敲 CMD202612210010 与心跳
LIUDI202612210004、LIUDI202612210005）只读：

- verdict=contrast_flaw_open，chain_ok=true，
  diff matched 7 / missing_all 5：七令行全 matched，
  guard_v8/wake_v9/cmd006/closure_letter/
  acceptance_gate 五行 missing_all 逐行点名。
- queue_ids=[]，三敲 knock_not_receipt、三心跳
  heartbeat 逐封排除；decision accept 拒
  incomplete_missing，aligned_with_v23=true，
  never_source 源信非敲门/心跳。
- 队列空置 60.7 分钟（距 CMD007），worst_age_tier=
  report_due 面标（面标不发信）；sim_stage_contrast=
  S1_pending_before_order。
- cross_check_v25 仅 order:CMD202612210010 新行
  （v25 matched 6/missing_all 5），aligned_with_v25=
  true；unexpected 外来销账 CMD004→LIUDI002 单列，
  重复 id 无；两案 draft_status 均
  blocked_pending_receipts，problems 逐行点名
  guard_v8/wake_v9/cmd006 missing_all。

CMD007 装席回执仍待，对照面过不冒充真回执到齐，
也不等于未开工；report_due 只是面标，上报/敲门归
指挥官走流水。

## 边界

样机未入账本、未发信，入仓发信由指挥官亲手走流水；
现行生产仍 v6 流水（99068462/34/34），回滚留 v6，
唤醒仍 2 分钟轮询不冒充真实时；夜里照白天干、优化
不回退照记，头像恢复自述待亲眼实证；脑登记待
embedding，判定 2026-12-25；通话 OFF_RESERVED，
零 D1、零新凭证、不发信不 push。本线已空，可立刻补位。
