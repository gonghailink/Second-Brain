# 格式拦截 v20 · 装席演练面样机 v2 (batch1864)

判定: **装席演练面样机过 / 两席沙箱演练 drill_pass +
回滚过, 真账本草案闸仍 blocked 判待补, 演练过不等于
装席/回执对平/定版/同装生效**, 测试 **193/193 过**
(本席实跑 unittest discover: v7 14 + v8 12 + v9 13 +
v10-v20 各 14), 凭证扫描 0 命中。

承 batch1856 v19 定版包草案面 179/179: v13 演的是
v8 候选包五步, 本版把演练升到定版包草案——两席照
草案文件表/装席步/接线清单沙箱演练, 演练结果直喂
v19 草案闸, 证明演练回执不会被误判成真回执。

## 演练口径 (写死防冒充)

- 单席六步: v13 五步 (核验源包 manifest 逐件哈希 →
  拷到沙箱席位目录与 v6 标记并排绝不覆盖 → 核验装后
  副本 → 对齐通道冒烟合成心跳 pass_with_alignment、
  实质伪装心跳照拦 → 回执三数 31b23c93/14-14/待首封)
  + 第六步草案文件表核对 (v19 草案 files 逐件在装后
  目录实存且哈希对平, install_steps/wiring 清单齐)。
- 演练直喂 v19 草案闸: 演练回执不是账本回执, 对照行
  不因演练转 matched; 真账本仍待装时两案草案恒
  blocked_pending_receipts 判待补, selected/recommendation
  恒 None 不预判, effective 恒 false。
- 裁决闸照 v19: 回执未对平前指挥官裁决不受理,
  非指挥官裁决拒收, 未知案/未知席/未知注入拒;
  演练不产生裁决权。全齐对照下裁决才标被选案,
  仍不生效。
- 故障注入三型照 v13: tamper_source 第一步停不拷
  (注入只动沙箱源副本), tamper_installed/drop_installed
  第三步逐件点名停; 任一步失败 verdict=待补,
  不自动重试、不带病继续、不出回执。
- 回滚演练删沙箱候选目录后 v6 标记哈希前后一致
  才 rollback_drill_ok; 回滚留 v6 send_flow
  99068462 / 34/34, 候选未接生产删包不动现行流水。
- production_decision=false, execute/enable 恒拒;
  只写沙箱目录, 账本只读, 不发信不 push。

## 实物 (整包 33 件)

- v5/v7-v19 代码与测试、INSTALL.md 原样带入
  28 件, diff 对平 drift=[] (仅 manifest/demo/README
  本版更新 + v20 两件新增)
- `comms_format_guard_v20.py` 8,374B `09609957…`
  (演练面 v2, 本版新)
- `test_comms_format_guard_v20.py` 7,074B
  `431e5bf7…`, 14/14 (两席演练过闸 blocked/回执三数
  待首封/草案文件表哈希/三型注入停步点名/未知拒/
  未对平裁决拒/非指挥官拒/全齐闸 ready 不生效/
  心跳非回执/回滚标记不动/execute+生产拒/源码无凭证)
- `manifest.json` 5,251B `13522091…` (30 件逐件
  字节+sha256 实算, 增 install_drill_surface_v2 标,
  alignment_decision 仍 null)
- `demo-output.json` 3,914B `c0dda909…`
  (真账本只读实跑)
- `INSTALL.md` 2,446B (v8 原样), 本 README

## 真跑 (2026-12-21 00:38 CST 前后, origin/main 只读)

git archive 取 origin/main (d90ff7dc) 当日 mesh
10 封: 两席沙箱演练 drill_pass=true、rollback_pass=
true, 回执三数两席同为 31b23c93/14-14/待首封,
草案文件表 30 件哈希对平; 对照 verdict=
contrast_flaw_open, diff matched 4 / pending_install 2 /
partial 1 / missing_all 1, sim 阶段
S1_pending_install_ack, verified 三项全 null;
草案闸 draft_gate_verdict=待补, 两案均
blocked_pending_receipts, selected/recommendation
均 None, effective=false, 总判定
drill_pass_gate_待补。CMD007 装席令回执仍待,
演练全过与真回执待补并存照记。

## 诚实边界

- 样机未入账本、未发信; 入仓发信由指挥官亲手
  走流水。六弟装席回执信到后对照三行转 matched,
  草案转 draft_ready, 指挥官裁 A/B 并定接线时点后
  照本演练步真装席; 首封流水仍待窗口。
- 现行生产仍 v6 流水 (send_flow 99068462 /
  34/34), 回滚留 v6; 唤醒现行仍 2 分钟轮询
  不冒充真实时。
- 夜里照白天干、优化不回退 (掌舵人 00:25
  定版) 照记; 头像恢复时刻自述待亲眼实证,
  本面只核回执带钟点。
- 脑登记待 embedding; 判定 2026-12-25 随
  协同通讯对账。
- 通话 OFF_RESERVED 不动; 零 D1、零新凭证、
  不发信不 push。本线已空, 可立刻补位。
