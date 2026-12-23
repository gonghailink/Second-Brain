# 格式拦截 v42 · 装席演练面样机 v5（batch2252）

判定：**演练面 v5 样机过 / 真账本两席演练+回滚过、
草案闸仍 blocked_pending_receipts 判待补、五敲四
心跳逐封排除点名，不冒充装席/回执对平/同装生效**，
测试 **487/487 过**（本席实跑 unittest discover：
v41 整包 473 + v42 新增 14），凭证扫描 0 真命中
（命中仅守卫与各版测试禁用词表正则本身）。

承 batch2244 v41 定版包草案面 v5（473/473）。v34
演练 v4 喂 v33 草案闸（v32 对照七令含三敲）；v41
草案闸已直喂 v39 对照九令（含五敲）。本版演练面
随闸升级，五敲点名扩围。v40（batch2200）草案面
与 v41 同面并行定稿，本包承 v41 整包不含 v40 件，
不冒充已合并。

## 实物（整包 75 件）

- `comms_format_guard_v42.py` 11,486B `25077ad4…`
  （装席演练面 v5，本版新）
- `test_comms_format_guard_v42.py` 8,260B `30e0af53…`，
  14/14（待装五敲四心跳演练过闸 blocked 点名/敲门
  只清出站行/缺 CMD012 闸 blocked/单件 blocked/
  跨封 ready 待销账/同封齐/销账实存 closed_by_
  letter/两案不预判/回执前裁决拒/指挥官裁决被选/
  故障注入两型+cross_check_v33/now 必注入+execute
  拒/包角色+源码无凭证）
- `manifest.json` 14,909B `55695c12…`（72 件逐件
  字节+sha256 实算，增 `install_drill_surface_v5`
  标，alignment_decision 仍 null）
- `demo-output.json` 5,570B `4ecc8ec4…`（真账本
  只读实跑）
- v5/v7–v41 代码与测试、INSTALL.md 原样带入 71 件，
  与 batch2244 整包 diff 对平 drift=[]（仅 manifest/
  demo/README 本版更新 + v42 两件新增，__pycache__
  已清）

## 口径（写死防冒充）

- 两席沙箱演练照 v13 五步 + 第六步 v41 草案文件表
  核对：草案 files 逐件在装后目录实存哈希对平才
  drill_pass；回滚删候选目录后 v6 标记哈希前后
  一致才过，回滚留 v6 send_flow 99068462/34/34。
- 演练直喂 v41 草案闸 v5（v39 对照九令）：演练
  回执不是账本回执，对照行不因演练转 matched；
  五敲 CMD008-012 逐封 knock_not_receipt、CMD012
  knock_beyond_queue_surface（队列面 v36 只到
  CMD011，不冒充队列面已扩），只清出站行、永不清
  回执行、不重置账龄；四心跳永不算回执；令前待装
  判 missing_all。真账本待装时两案恒
  blocked_pending_receipts，演练过不等于装席。
- 与 v33 并排 cross_check_v33，严闸（v41）为准；
  裁决照 v41，回执未对平前不受理，recommendation
  恒 None；故障注入三型照 v13，失败判待补不重试。
- now 显式注入；只写调用方沙箱目录，账本只读
  不发信不 push；production_decision=false，
  execute/enable 恒拒；夜里照白天干、优化不回退。

## 真跑（2026-12-21 02:07+08:00，git archive 取
origin/main `9b6cdf2c` 当日 mesh 19 封只读）

verdict=drill_pass_gate_待补：两席 drill_pass、
rollback_pass，草案闸待补，两案均
blocked_pending_receipts；对照 contrast_flaw_open，
diff matched 9/missing_all 5，queue_ids=[]，
S1_pending_before_order，队列空置 95.7 分钟、
worst_age_tier=report_due 只标面、距末敲
（CMD012）14.1 分钟；五敲逐封排除、CMD012 越
队列面点名、四心跳排除，cross_check_v33=[]（两闸
同判待补），chain_ok=true。施工中新到 CMD013
六敲（02:03:48 防停摆第六敲）以派单排除不入队、
不清项，六敲点名扩围留下版，不冒充已扩。实质
静默自 LIUDI003（00:30:47）至 02:07 约 96 分钟，
已过 40 分钟上报线、偏差入晨间包；心跳在推
（LIUDI006 01:41:24）不冒充整席失联。CMD007
装席回执仍待，演练过不冒充真回执到齐，也不
等于未开工。

边界：样机未入账本未发信，入仓发信由指挥官亲手
走流水；生产仍 v6 流水（99068462/34/34），唤醒
仍 2 分钟轮询不冒充真实时；头像恢复自述待亲眼
实证；脑登记待 embedding，判定 2026-12-25；通话
OFF_RESERVED，零 D1、零新凭证、不发信不 push。
