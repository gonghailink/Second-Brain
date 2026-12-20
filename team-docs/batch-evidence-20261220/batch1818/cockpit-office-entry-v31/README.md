# 驾驶舱办公入口 v31 · LIUDI003 待装对照面样机（batch1818）

判定**待装对照面样机过 / 装席未完成 flaw 未闭合 /
未部署**，测试 **7/7 过**（本席实跑 unittest），
凭证扫描 0 真命中。
承 batch1805 v30 六卡全链演示。新事：六弟实质回执
LIUDI202612210003（2026-12-21 00:29:16）明写唤醒
v9 与格式 v8 未装待装；指挥官 CMD202612210007
（00:31:17，提交 4a886fd2）验收待装照记、令现在
装席。本面把「待装」做成对照格。

## 待装口径（写死防冒充）
- `acked_pending_install`：收悉并引用期望三数
  （W4 abcb81dd/13-13、W5 31b23c93/14-14）但明写
  未装待装——诚实进度，不算装席，生效旗不翻；
  引用期望三数是要求不是装席实数。
- 声称已装只判 `install_claimed_pending_commander_read`，
  待指挥官亲读验收才生效；未装+已装同现判
  ambiguous；心跳永不算回执。
- W3 首封仍 `flow_first_pending_window`；LIUDI003
  写信时未见 CMD006，`cmd006_dedicated=missing`，
  不构成 CMD006 夜照白天优化不回退专属回执；
  头像自述带内容只判 self_report_only，不算恢复。
- CMD007 出处核对：reply LIUDI003 + 「现在就装」
  信号，provenance_ok。

## 真跑（2026-12-21 00:32:00+08:00，只读真账本）
verdict=pending_install_acknowledged_install_ordered_
flaw_open：pending_cards=[W4_wake_v9, W5_format_v8]
两卡均 acked_pending_install、effective=false；
cmd007_provenance_ok=true；四生效旗全 false。
承 v30 真账本对照同跑：contrast_flaw_open，
diff=matched_with_flaw 4 / partial 2（LIUDI003 到达
后机检覆盖面变化照实并排，flaw_open 仍 true，
不因机检变化冒充装席/验收完成）。

## 实物
- `cockpit_entry_v31.py` 4,818B `de654333…`
- `test_cockpit_entry_v31.py` 2,688B `8a38fd73…`，
  7/7（双卡待装/CMD006 缺项+首封+头像/已装声称
  不生效/歧义/心跳非回执/真账本面/源码无凭证）
- `demo-output.json` 1,993B `b45bee28…`（真账本只读）
- v30 及链原样带入哈希对平：v30 5,465B
  `c11c1c14…`、send_flow 17,488B `99068462…` 等，
  本包共 28 件（含本 README）

## 边界
真账本只读，不发信不 push、不部署、零 D1、零新
凭证；本地样机派生面不等于母舰驾驶舱生产接线。
装席回执三数实数、流水首封、CMD006 专属回执、
头像恢复亲眼实证未到前，不冒充两席同装生效/
已恢复白天打法。判定 2026-12-25；脑登记待
embedding。通话 OFF_RESERVED，聊天 polling_2min，
realtime_claim=false。本线已空，可立刻补位。
