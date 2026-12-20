# 格式拦截 v21 · 待装入面样机 v2 (batch1870)

判定: **待装入面样机过 / 真账本两件仍待装已下装席令、
账龄 waiting 判待补, 不冒充装席/回执对平/同装生效**,
测试 **207/207 过** (本席实跑 unittest discover:
v7 14 + v8 12 + v9 13 + v10-v21 各 14),
凭证扫描 0 真命中 (命中仅拦截器凭证形态正则与
各版测试禁用词表本身)。

承 batch1864 v20 装席演练面 v2 193/193: v14 待装
入面只分待装确认/装席回执, 本版补时间一格——
待装从何时起、装席令何时下、等了多久、被哪封
真回执取代、有没有装完又回退说待装。

## 待装时间线口径 (写死防冒充)

- 逐件 (guard_v8 / wake_v9) 事件链按 ts_bj 排序:
  pending_ack (LIUDI003 形, 三数只是收悉期望值)
  → install_ordered (CMD007, 命令不是回执、不清项)
  → installed_verified (v15 三数对平才算)
  → closed (指挥官销账信 reply 装席源信)。
- 账龄自装席令起算 (无令自待装确认起), 分级
  只作面标: waiting <10 分 / knock_due >=10 分 /
  report_due >=40 分; 面标不发信、不敲人,
  敲不敲归指挥官走流水。now 必须显式注入,
  不读系统钟; 坏 ts 判 age_unknown 不猜。
- 取代与回退: 真装席回执取代待装, superseded_by
  点名源信; 已装后再来待装确认判
  regression_conflict 待亲读, 不自动回退;
  声称已装但三数缺/错判 claimed_incomplete 不清项。
- 心跳永不入链、不重置账龄; 派单引用期望三数
  不入链; v20 演练回执传进来判
  drill_not_ledger_refused, 演练过不等于装席。
- 与 v18 对照 / v19 草案闸并排: 待装行在,
  草案恒 blocked 判待补; 时间线全齐也只待
  指挥官亲读销账, effective 恒 false 直到
  销账信实存; production_decision=false,
  execute/enable 恒拒。只读账本, 不发信不 push。

## 实物 (整包 35 件)

- v5/v7-v20 代码与测试、INSTALL.md 原样带入
  30 件, diff 对平 drift=[] (仅 manifest/demo/
  README 本版更新 + v21 两件新增)
- `comms_format_guard_v21.py` 12,010B `1e99522d…`
  (待装时间线入面 v2, 本版新)
- `test_comms_format_guard_v21.py` 6,585B
  `7635f766…`, 14/14 (待装→令下账龄/敲报分级
  面标/心跳不重置/令非回执/真回执取代/销账闭合/
  回退冲突/声称缺数/演练拒/now 必注入/未知件拒/
  坏 ts 不猜/真形草案 blocked/execute+生产拒+
  源码无凭证)
- `manifest.json` 5,603B `eb8e9e06…` (32 件逐件
  字节+sha256 实算, 增
  pending_install_intake_surface_v2 标,
  alignment_decision 仍 null)
- `demo-output.json` 1,422B `476544a1…`
  (真账本只读实跑)
- `INSTALL.md` 2,446B (v8 原样), 本 README

## 真跑 (2026-12-21 00:40 CST, origin/main 只读)

git archive 取 origin/main (c802c528) 当日 mesh
10 封, now 显式注入 00:40:17: 两件同态
install_ordered_waiting_receipt——待装确认
LIUDI003 00:29:16, 装席令 CMD007 00:31:17,
账龄 9.0 分 waiting (未到 knock_due 面标),
verified/closed 均 null; CMD006 专属回执仍缺;
对照 contrast_flaw_open, diff matched 4 /
pending_install 2 / partial 1 / missing_all 1;
草案闸判待补, 两案均 blocked_pending_receipts,
effective=false。CMD007 装席回执仍待,
回执未到不冒充已装, 也不等于未开工。

## 诚实边界

- 样机未入账本、未发信; 入仓发信由指挥官亲手
  走流水。六弟装席回执信到后时间线转
  installed_verified 并点名取代待装, 指挥官
  亲读销账后才 closed/effective。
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
