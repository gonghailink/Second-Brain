# 格式拦截 v22 · 装席回执入面样机 v2 (batch1878)

判定: **装席回执入面样机过 / 真账本装席令后回执队列
为空判待补, 不冒充装席/回执对平/同装生效**,
测试 **221/221 过** (本席实跑 unittest discover:
v7 14 + v8 12 + v9 13 + v10-v22 各 14),
凭证扫描 0 真命中 (命中仅拦截器凭证形态正则与
各版测试禁用词表本身)。

承 batch1870 v21 待装入面 v2 207/207: v15 装席回执
入面只答有没有全齐回执, v21 答等了多久; 本版补
队列一格——装席令 (CMD007) 后到了几封、逐封什么形、
逐件最优到哪一步、三卡同封齐还是跨封拼齐。

## 装席回执队列口径 (写死防冒充)

- 只认装席令之后六弟实质信入队; 令前待装照记
  (LIUDI003) 不入队, 心跳永不入队, 派单/命令/
  敲门信 (CMD008 形) 不入队, v20 演练回执判
  drill_not_ledger_refused 不入队。排除逐封点名理由。
- 逐封走 v15 classify_receipt, 逐件 (guard_v8 /
  wake_v9) 与 CMD006 取最优态并点名 from_letter;
  声称已装三数缺/错判 claimed_incomplete 不清项,
  待装确认不清项; 重复 id keep_both 不自动合并。
- 不拼凑: 三卡 complete 须同封才判
  ready_for_commander_acceptance; 跨封拼齐单列
  complete_across_receipts_pending_commander_read,
  flaw=complete_across_receipts 照记, 待指挥官亲读。
- 队列齐也只待指挥官亲读验收销账; effective 恒
  false 直到销账信实存 (v21 时间线 closed 才翻),
  production_decision=false, execute/enable 恒拒。
- 与 v21 时间线 / v18 对照 / v19 草案闸并排;
  now 显式注入不读系统钟。只读账本, 不发信不 push。

## 实物 (整包 37 件)

- v5/v7-v21 代码与测试、INSTALL.md 原样带入
  32 件, diff 对平 drift=[] (仅 manifest/demo/
  README 本版更新 + v22 两件新增)
- `comms_format_guard_v22.py` 9,726B `f2e3170d…`
  (装席回执队列入面 v2, 本版新)
- `test_comms_format_guard_v22.py` 6,727B
  `8989b30c…`, 14/14 (空队等待/令前排除/心跳
  不入队/同封齐 ready 不生效/跨封 flaw/partial
  点名/声称缺数/令后待装/演练拒/重复 id
  keep_both/指挥官信不入队/now 必注入/真形草案
  blocked/execute+生产拒+源码无凭证)
- `manifest.json` 5,954B `e4a73dde…` (34 件逐件
  字节+sha256 实算, 增
  install_receipt_intake_surface_v2 标,
  alignment_decision 仍 null)
- `demo-output.json` 1,605B `ccdef351…`
  (真账本只读实跑)
- `INSTALL.md` 2,446B (v8 原样), 本 README

## 真跑 (2026-12-21 00:42 CST, origin/main 只读)

git archive 取 origin/main (af6c57a2) 当日 mesh
11 封, now 显式注入 00:42:30: 装席令
CMD202612210007 后回执队列为空——LIUDI002/003
令前排除, 心跳排除, CMD001-008 指挥官信不入队
(含 CMD008 00:41:45 敲门信, 亲读原文: 令后
10 分钟无装席回执敲门报进度); 两件 best 均
no_receipt, CMD006 未齐, 时间线账龄 knock_due,
对照 contrast_flaw_open, diff matched 4 /
pending_install 2 / partial 1 / missing_all 1;
草案闸判待补, 两案均 blocked_pending_receipts,
effective=false。CMD007 装席回执仍待, 队列空
不冒充已装, 也不等于未开工。

## 诚实边界

- 样机未入账本、未发信; 入仓发信由指挥官亲手
  走流水。六弟装席回执信到后入队逐封分类,
  同封齐才 ready, 指挥官亲读销账后才 effective。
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
