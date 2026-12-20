# 格式拦截 v34 · 装席演练面样机 v4（batch2100）

判定：**演练面 v4 样机过 / 两席沙箱演练+回滚过、
真账本草案闸仍待补两案 blocked_pending_receipts，
判待补，不冒充装席/回执对平/同装生效**，测试
**389/389 过**（本席实跑 unittest discover：v7 14 +
v8 12 + v9 13 + v10–v34 各 14），凭证扫描 0 真命中
（命中仅各版测试禁用词表本身）。

承 batch2078 v33 定版包草案面 v4（375/375）。v27
演练 v3 喂 v26 草案闸（出站六令含两敲）；本版演练
面随闸升级：直喂 v33 草案闸 v4（v32 对照、出站
七令含 CMD008/009/010 三敲、实况源 v29 队列 v3 +
v30 验收闸）。

## 实物（整包 61 件）

- `comms_format_guard_v34.py` 10,520B `72fae4ca…`
  （演练面 v4，本版新）
- `test_comms_format_guard_v34.py` 7,927B `96716968…`，
  14/14（待装三敲三心跳演练过闸 blocked/敲门只清
  出站行/缺 CMD010 闸 blocked 点名/单件 blocked/
  跨封闸 ready/同封齐 ready/销账实存
  closed_by_letter 不生效/两案不预判/回执前裁决拒/
  指挥官裁决被选/tamper_source 第一步停/
  drop_installed 点名+cross_check_v26 严闸为准/
  now 必注入+execute 拒+未知案注入拒/
  文件角色+源码无凭证）
- `manifest.json` 10,120B `25a38daa…`（58 件逐件字节+
  sha256 实算，增 `install_drill_surface_v4` 标，
  alignment_decision 仍 null）
- `demo-output.json` 5,171B `79769af1…`（真账本只读
  实跑 + 两席沙箱演练）
- v5/v7–v33 代码与测试、INSTALL.md 原样带入 56 件，
  diff 对平 drift=[]（仅 manifest/demo/README 本版
  更新 + v34 两件新增，__pycache__ 已清）

## 演练口径（写死防冒充）

- 两席沙箱照 v13 五步（核验源包 manifest 逐件哈希 →
  拷席位目录与 v6 标记并排绝不覆盖 → 核验装后副本 →
  对齐通道冒烟 → 回执三数首封恒待首封）+ 第六步
  v33 草案文件表核对：files 逐件装后实存哈希对平、
  install_steps/wiring 齐全才 drill_pass。
- 演练回执不是账本回执，对照行不因演练转 matched；
  三敲只清出站行、永不清回执行、不重置队列账龄，
  心跳永不算回执，令前待装照记判 missing_all；真
  账本仍待装时两案恒 blocked_pending_receipts 判
  待补，演练过不等于装席/回执对平/定版生效。
- cross_check_v26 照 v33：两闸不一致严闸（v33）为准，
  不许挑松闸交差；口径差不冒充冲突。
- 裁决只认指挥官且回执未对平前不受理，非指挥官
  拒收，未知案拒；演练不产生裁决权，recommendation
  恒 None 不预判。
- 故障注入三型照 v13：tamper_source 第一步停不拷、
  tamper_installed/drop_installed 第三步逐件点名停，
  任一步失败判待补，不自动重试、不带病继续。
- 回滚删沙箱候选后 v6 标记哈希前后一致才过；回滚
  留 v6 send_flow 99068462 / 34/34。
- 只写调用方沙箱目录；账本只读不发信不 push，
  now 显式注入，production_decision=false，
  execute/enable 恒拒。

## 真跑（2026-12-21 01:39:00+08:00，只读真账本）

git archive 取 origin/main `4f37de8b` 当日 mesh 16 封
（CMD 11/LIUDI 5，含四敲 CMD202612210011——期望表
仍七令，四敲只作非回执排除照记）只读 + 沙箱演练：

- verdict=drill_pass_gate_待补：两席 drill_pass、
  rollback_pass 均 true，草案文件表核对 58 件逐件
  对平（install_steps 5/wiring 4），v6 标记未动。
- 对照 contrast_flaw_open，diff matched 7（出站
  七令）/missing_all 5，queue_ids=[]，
  sim_stage_contrast=S1_pending_before_order，队列
  空置 67.7 分钟、worst_age_tier=report_due 只标面；
  三敲三心跳逐封排除点名。
- 两案 draft_status 均 blocked_pending_receipts，
  problems 逐行点名 guard_v8/wake_v9/cmd006
  missing_all（no_receipt_after_order）；
  cross_check_v26=[]（两闸同判待补）。

CMD007 装席回执仍待，演练面过不冒充真回执到齐，
也不等于未开工。

## 边界

样机未入账本、未发信，入仓发信由指挥官亲手走流水；
现行生产仍 v6 流水（99068462/34/34），回滚留 v6，
唤醒仍 2 分钟轮询不冒充真实时；夜里照白天干、优化
不回退照记，头像恢复自述待亲眼实证；脑登记待
embedding，判定 2026-12-25；通话 OFF_RESERVED，
零 D1、零新凭证、不发信不 push。
