# 格式拦截 v27 · 装席演练面样机 v3（batch1950）

判定：**演练面 v3 样机过 / 真账本两席演练 drill_pass +
回滚过，v26 草案闸 v3 仍 blocked_pending_receipts
判待补，不冒充装席/回执对平/同装生效**，测试
**291/291 过**（本席实跑 unittest discover：v7 14 +
v8 12 + v9 13 + v10–v27 各 14），凭证扫描 0 真命中
（命中仅拦截器凭证形态正则与各版测试禁用词表本身）。

承 batch1935 v26 定版包草案面 v3（277/277）。v20 演练
v2 喂 v19 草案闸（v18 全账本口径）；本版新格＝装席
演练 v3：演练面随闸升级，直喂 v26 草案闸 v3
（v25 队列口径、出站六令含 CMD008/009 两敲）。

## 实物（整包 47 件）

- `comms_format_guard_v27.py` 9,424B `f22a3c70…`（演练面 v3，本版新）
- `test_comms_format_guard_v27.py` 7,836B `e53885b2…`，14/14
  （令前待装演练过闸 blocked 点名/两敲+心跳不清回执行/
  缺令 blocked/单件 blocked 点名/跨封闸 ready 待销账/
  同封齐草案文件表核对/销账实存 closed_by_letter/
  两席回滚 v6 不动/回执前裁决拒/指挥官裁决被选/
  非指挥官裁决拒/v19 对账严闸为准/注入三型停+
  now 必注入+execute 拒/文件角色+源码无凭证）
- `manifest.json` 7,684B `803152d2…`（44 件逐件字节+sha256
  实算，增 `install_drill_surface_v3` 标，
  alignment_decision 仍 null）
- `demo-output.json` 4,120B `6c2ada75…`（真账本只读实跑）
- v5/v7–v26 代码与测试、INSTALL.md 原样带入 42 件，
  diff 对平 drift=[]（仅 manifest/demo/README 本版更新
  + v27 两件新增）

## 演练口径（写死防冒充）

- 两席沙箱照 v13 五步（核验源包逐件哈希 → 拷到席位
  目录与 v6 标记并排绝不覆盖 → 核验装后副本 → 对齐
  通道冒烟 → 回执三数首封恒待首封），第六步核 v26
  草案文件表逐件实存哈希对平 + install_steps/wiring
  清单齐全，才 drill_pass。
- 演练回执不是账本回执：对照行不因演练转 matched；
  敲门令 CMD008/009 只清出站行、心跳永不算回执、
  令前待装照记判 missing_all；真账本仍待装时两案
  草案恒 blocked_pending_receipts 逐行点名判待补。
- 与 v19 草案闸并排对账 cross_check_v19：两闸不一致
  严闸（v26 队列口径）为准，不许挑松闸交差。
- 裁决只认指挥官且回执未对平前不受理，非指挥官拒；
  recommendation 恒 None，演练不产生裁决权。
- 故障注入三型照 v13 逐件点名停，不自动重试；
  回滚删沙箱候选后 v6 标记哈希不变才过，回滚留 v6
  send_flow 99068462 / 34/34。
- 只写调用方沙箱目录，账本只读不发信不 push；
  now 显式注入，production_decision=false，
  execute/enable 恒拒。

## 真跑（2026-12-21 01:05:18+08:00，只读真账本）

git archive 取 origin/main `9d54c624` 当日 mesh 13 封
（CMD 9/LIUDI 4，含心跳 LIUDI202612210004）只读，
沙箱 /tmp 演练：

- verdict=drill_pass_gate_待补，两席 drill_pass、
  rollback_pass，v6 标记未动；草案文件表 44 件逐件
  哈希对平，install_steps 5 / wiring 4；演练回执三数
  两席均 31b23c93 / 14/14 / 待首封（演练数非账本回执）。
- 对照 contrast_flaw_open，diff matched 6（出站六令）/
  missing_all 5，queue_ids=[]，
  sim_stage_contrast=S1_pending_before_order，chain_ok=true。
- 两案 draft_status 均 blocked_pending_receipts，problems
  逐行点名 guard_v8/wake_v9/cmd006 missing_all
  （no_receipt_after_order）；cross_check_v19=[]
  （两闸同判待补）。

CMD007 装席回执仍待，演练过不冒充真回执到齐，
也不等于未开工。

## 边界

样机未入账本、未发信，入仓发信由指挥官亲手走流水；
现行生产仍 v6 流水（99068462/34/34），回滚留 v6，
唤醒仍 2 分钟轮询不冒充真实时；夜里照白天干、优化
不回退照记，头像恢复自述待亲眼实证；脑登记待
embedding，判定 2026-12-25；通话 OFF_RESERVED，
零 D1、零新凭证、不发信不 push。本线已空，可立刻补位。
