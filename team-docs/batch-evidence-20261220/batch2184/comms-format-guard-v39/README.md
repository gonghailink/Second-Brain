# 格式拦截 v39 · 真账本对照面样机 v5（batch2184）

判定：**对照面 v5 样机过 / 真账本 diff matched 9 /
missing_all 5、五敲四心跳逐封排除点名、两案草案仍
blocked_pending_receipts 判待补，不冒充装席/回执
对平/同装生效**，测试 **459/459 过**（本席实跑
unittest discover：v7 14 + v8 12 + v9 13 +
v10–v39 各 14），凭证扫描 0 真命中（命中仅各版
测试禁用词表正则本身）。

承 batch2171 v38 全链演示 v4（445/445）。v32 对照
面 v4 期望表只到 CMD010 三敲、实况源 v29 队列 v3
+ v30 验收闸；此后 CMD011 四敲、自动心跳
LIUDI006、CMD012 五敲（01:52:52，本版施工中到账）
到账，v33 草案闸 v4、v35 时间线 v4、v36 队列 v4、
v37 验收销账面 v4、v38 全链演示 v4 已备。本版
对照面随闸升级，intake 直喂 v33 草案闸 v4 +
v38 全链 chain_ok。

## 实物（整包 71 件）

- `comms_format_guard_v39.py` 14,368B `5e7803b4…`
  （真账本对照面 v5，本版新）
- `test_comms_format_guard_v39.py` 9,712B `f17bf37f…`，
  14/14（九令 matched 回执行 missing/CMD011+012
  新行 cross_check_v32 对平/五敲四心跳永不作回执/
  令前待装 S1/账龄 report_due 面标距末敲实算/
  单件 S2/跨封 S3 闸 missing/同封 S4/销账 S5/
  非装席销账 unexpected/重复 keep_both/
  now 必注入/intake 草案 blocked 链 ok/
  包角色+execute 拒+源码无凭证）
- `manifest.json` 14,092B `dff8b385…`（68 件逐件
  字节+sha256 实算，增
  `real_ledger_contrast_surface_v5` 标，
  alignment_decision 仍 null）
- `demo-output.json` 7,832B `2112e719…`（真账本
  只读实跑）
- v5/v7–v38 代码与测试、INSTALL.md 原样带入 65 件，
  与 batch2171 整包 diff 对平 drift=[]（仅 manifest/
  demo/README 本版更新 + v39 两件新增，__pycache__
  已清）

## 口径（写死防冒充）

- 期望表九令：CMD003/005/006/007 + 五敲
  CMD008/009/010/011/012；回执期望 guard_v8 三数
  （31b23c93/14-14/首封 id）、wake_v9 三数
  （abcb81dd/13-13/冷60相位）、CMD006 七项、销账
  信 reply 装席源信、验收闸一行。五敲全是命令
  不是回执，实存只清出站行，不清任何回执行、
  不重置队列账龄。
- 实况源 v36 队列 v4 + v37 验收闸：只认装席令后
  六弟实质信，逐卡最优态点名 from_letter；令前
  待装判 no_receipt 不冒充装席；心跳永不算回执，
  声称缺数判 partial、冲突判 conflict、重复 id
  keep_both；非装席销账（如 CMD004→LIUDI002）
  单列 unexpected 不算闭合。
- 队列面 v36 敲门表只到 CMD011，CMD012 以派单
  排除不入队；v39 knock_not_receipt 补点名五敲、
  knock_beyond_queue_surface 点名 CMD012、距末敲
  分钟按五敲实存 ts 实算，不冒充队列面已扩。
- 与 v32 并排对账 cross_check_v32：同名行 diff
  一致才对平，新增两行单列成因
  new_order_row_cmd011/012_named，严闸为准；
  账龄直取 v36/v35 只标面不发信不敲人。
- 草案闸走 v33（闸行只读七令、不读 CMD011/012
  行，照记 draft_gate_reads_cmd011_cmd012_rows=
  false）：回执行未清两案恒
  blocked_pending_receipts，严的 v39 对照为准。
- 对照只报 diff：不验收、不销账、effective 恒
  false、production_decision=false、execute 恒拒
  EXECUTE_RESERVED_COMMANDER_FLOW；now 显式注入，
  只读账本不发信不 push、零 D1、零新凭证。

## 真跑（2026-12-21 01:55+08:00，git archive 取
origin/main `e694ca6d` 当日 mesh 18 封只读）

当日 mesh 18 件（CMD 12 / LIUDI 6＝心跳 4 + 实质
2；新到 CMD202612210012 五敲 ts 01:52:52、自动
心跳 LIUDI202612210006 ts 01:41:24，均非实质
回执、不清项）。verdict=contrast_flaw_open，diff
matched 9（九令）/missing_all 5（guard_v8/
wake_v9/cmd006/closure_letter/acceptance_gate）；
队列空 queue_ids=[]，五敲四心跳逐封排除点名，
missing 三项均 no_receipt，decision refused/
incomplete_missing；sim_stage_contrast=
S1_pending_before_order；worst_age_tier=
report_due 只标面，队列空置 83.7 分钟、距末敲
CMD012 2.1 分钟；cross_check_v32 仅新增两行
成因、aligned_with_v32=true（v32 diff matched 7/
missing_all 5）；两案草案均
blocked_pending_receipts，problems 逐行点名
guard_v8/wake_v9/cmd006 missing_all；chain_ok=
true，verified_counts=[0,0,1,3,3]。实质静默自
LIUDI003（00:30:47）至 01:55 约 84 分钟，已过
40 分钟上报线、偏差入晨间包；心跳在推，不冒充
整席失联。CMD007 装席回执仍待，对照面过不冒充
真回执到齐，也不等于未开工。

## 边界

样机未入账本、未发信，入仓发信由指挥官亲手走
流水；生产仍 v6 流水（99068462/34/34），回滚
留 v6，唤醒仍 2 分钟轮询不冒充真实时；夜里照
白天干、优化不回退照记，头像恢复自述待亲眼
实证；脑登记待 embedding，判定 2026-12-25；
通话 OFF_RESERVED，零 D1、零新凭证、不发信
不 push。
