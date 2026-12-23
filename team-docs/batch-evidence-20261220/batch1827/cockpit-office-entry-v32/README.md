# 驾驶舱办公入口 v32 · 装席回执面样机（batch1827）

判定**装席回执面样机过 / 装席回执未到 flaw 未闭合 /
未部署**，测试 **7/7 过**（本席实跑 unittest），
凭证扫描 0 真命中（唯一命中为带入的 guard 凭证形态
正则与本版测试禁用词表本身）。
承 batch1818 v31 LIUDI003 待装对照面。CMD202612210007
（2026-12-21 00:31:17，提交 4a886fd2）已令现在装席；
本面补到达之后的一格：扫 CMD007 之后六弟实质回执，
逐卡核装席回执完整性。

## 装席回执口径（写死防冒充）
- 只认 CMD007 之后 LIUDI 回执/交付；LIUDI003 待装
  照记在令前，不算装席回执；心跳永不算回执。
- W4 唤醒 v9：`abcb81dd` + 13/13 + 冷60相位 + 已装；
  W5 格式 v8：`31b23c93` + 14/14 + 首封信件 id +
  已装；明写未装/待装判 `still_pending_install`，
  未装+已装同现判 ambiguous，缺项逐项点名
  （partial_missing_named / not_covered）。
- W6 CMD006：专属确认 + 优化五项逐项保留（6+1/
  导航/格式拦截/信到即醒/双账）+ 主席亲自实物 +
  头像恢复时刻，缺项点名不蒙混。
- 三卡齐也只判 `install_receipt_complete_pending_
  commander_read`，四生效旗不翻，验收归指挥官亲读
  销账；等待分级（<10 waiting / ≥10 knock_due /
  ≥40 report_due）只作面标，不发信不敲人。

## 真跑（2026-12-21 00:32:48+08:00，只读真账本）
verdict=waiting_install_receipt_flaw_open：
receipts_after_cmd007=[]，等 1.5 分钟 waiting；
承 v31 待装面 pending_cards=[W4_wake_v9,
W5_format_v8]、pending_face_verdict=
pending_install_acknowledged_install_ordered_
flaw_open；四生效旗全 false。回执未到不冒充已装席，
也不等于未开工。

## 实物
- `cockpit_entry_v32.py` 6,646B `88d6ee71…`
- `test_cockpit_entry_v32.py` 3,183B `87aeb574…`，
  7/7（三卡齐不生效/仍待装/缺项点名/歧义/心跳
  非回执/真账本面/源码无凭证）
- `demo-output.json` 1,010B `b4c2f51f…`（真账本只读）
- v31 及链原样带入哈希对平：v31 4,818B
  `de654333…`、send_flow 17,488B `99068462…` 等，
  本包共 29 件（含本 README）

## 边界
真账本只读，不发信不 push、不部署、零 D1、零新
凭证；本地样机派生面不等于母舰驾驶舱生产接线。
装席回执三数实数、流水首封、CMD006 专属回执、
头像恢复亲眼实证未到前，不冒充两席同装生效/
已恢复白天打法。判定 2026-12-25；脑登记待
embedding。通话 OFF_RESERVED，聊天 polling_2min，
realtime_claim=false。本线已空，可立刻补位。
