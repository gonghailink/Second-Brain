# 驾驶舱办公入口 v53 待装时间线样机 v2 (batch2163)

判定**待装时间线 v2 样机过 / 四敲四心跳入链只作可见非清项、末次心跳在末敲之后只刷新存活不销敲、账龄 report_due 面标、装席闸 blocked_pending_receipts 五项 pending、对齐两案 blocked、装席回执未到 flaw 未闭合 / 未部署**，测试 **6/6 过**（本席实跑 unittest，60.7s），凭证扫描 0 真命中（命中仅测试禁用词表本身）。

## 实物
- `cockpit_entry_v53.py` 10,786B `add88a47…`（待装时间线 v2 面，本版新）
- `test_cockpit_entry_v53.py` 4,692B `e0bef012…`，6/6（四敲分类、末敲后心跳不清项、龄期三档、cross_check_v46 可见性成因、真账本时间线面、源码无凭证）
- `demo-output.json` 17,477B `5a640a3e…`（真账本只读实跑）
- v52 及链原样带入哈希对平：v52 7,807B `ea6a2450…`、send_flow 17,488B `99068462…` 等，本包共 69 件（与 v52 包 diff 仅新增 v53 代码+测试、demo 刷新、README 更新，其余逐件一致；demo 内 manifest 快照口径）

## 口径
承 batch2137 v52 装席演练 v2（install_drill_v2_pass_real_flaw_open、清单五项全 pending、对齐两案 blocked_pending_receipts、回滚锚 99068462、CMD011 第四敲待回、report_due 面标）与 batch1985 v46 待装时间线（只认 CMD008/009 两敲），本面把时间线升级 v2：事件线当日信件按 ts_bj 排序逐封点名类别、封间间隔实算，敲门扩到四敲 CMD008/009/010/011，心跳含 LIUDI001/004/005/006，心跳/敲门/令前待装不清项；里程碑待装照记 LIUDI003、装席令 CMD007、四敲、末次实质、末次心跳各带时刻，末次心跳在末敲之后只刷新存活、不构成对敲门的实质回应、不销敲不清项；龄期分档 waiting <10 分 / knock_due 10–40 分 / report_due >=40 分（面标签，不发信不销账），report_due 时刻与超出分钟实算、只标待上报不自动上报；pending 五项逐项带 since=装席令时刻与龄期，回执队列空不清任何一项；与 v46 并排对账 cross_check_v46，事件差只许是敲门可见性扩围、状态龄期须对平、严口径以 v53 为准；对照段1 matched 不垫段2–5，演练过不等于已装席，execute 恒保留指挥官流水，销账信实存前 effective=false。

## 真跑（2026-12-21 01:47:57+08:00，只读真账本）
verdict=pending_timeline_v2_pass_real_flaw_open，drill_verdict=install_drill_v2_pass_real_flaw_open，current_stage=waiting_receipt；当日 mesh 17 件（CMD 11 / LIUDI 6＝心跳4+实质2），排除 17 封永不入队、队深 0；时间线事件 17、四敲 4、心跳 4，末次实质 LIUDI003（00:29:16）静默 78.7 分钟，末敲 CMD011（01:32:52）距今 15.1 分钟，末次心跳 LIUDI006（01:41:24）距今 6.6 分钟且在末敲之后（heartbeat_after_last_knock=true，只刷新存活不清项不销敲）；装席令 CMD007（00:31:17）已等 76.7 分钟龄期档 **report_due**（report_due_at 01:11:17，超出 36.7 分钟，只标面标签）；cross_check_v46 diffs 2 件（CMD010/011 knock_visibility_v2_only）、state_age_aligned=true、v46 敲 2 → v53 敲 4；对照五段段1 matched、段2 missing_all、段3 partial、段4 missing_all、段5 missing_all（closure_letter_id=null、effective=false），contrast diff matched1/partial1/missing_all3/violated0，base diff matched0/partial0/missing_all5；装席清单五项全 pending（W4/W5/W6/closure_letter/effective_flags），install_gate=blocked_pending_receipts，对齐两案均 blocked_pending_receipts、decision=null；回滚锚 send_flow `99068462` 对平 ok；整包 manifest 69 件 / 432,545B（demo 实跑快照口径）。回执未到不冒充已装席，也不等于未开工。

## 边界
真账本只读，不发信不 push、不部署、零 D1、零新凭证；本地样机派生面不等于母舰驾驶舱生产接线，时间线面通不等于两席同装生效。装席回执三数实数、流水首封、CMD006 专属回执、头像恢复亲眼实证未到前，不冒充已恢复白天打法。判定 2026-12-25，脑登记待 embedding，通话 OFF_RESERVED，聊天 polling_2min，realtime_claim=false。本线已空，可立刻补位。
