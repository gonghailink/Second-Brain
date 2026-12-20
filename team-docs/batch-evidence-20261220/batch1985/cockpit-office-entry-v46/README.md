# 驾驶舱办公入口 v46 待装时间线样机 (batch1985)

判定**待装时间线样机过 / 装席回执未到 flaw 未闭合 / 未部署**，测试 **8/8 过**（本席实跑 unittest），凭证扫描 0 真命中（唯一命中为测试禁用词表本身）。

## 实物
- `cockpit_entry_v46.py` 7,727B `e7d764a9…`（待装时间线面，本版新）
- `test_cockpit_entry_v46.py` 5,861B `752088c8…`，8/8（龄期分档边界/时间线排序间隔类别/心跳敲门不清项/report_due 阈值实算/pending 龄期逐项点名/无装席令 unknown/真账本时间线面/源码无凭证）
- `demo-output.json` 10,806B `9cd4247d…`（真账本只读实跑）
- v45 及链原样带入哈希对平：v45 6,506B `a4179ff0…`、send_flow 17,488B `99068462…` 等，本包共 55 件（与 v45 包 diff 仅新增 v46 代码+测试、demo 刷新、README 更新，其余逐件一致）

## 口径
承 batch1964 v45 装席演练（install_drill_pass_real_flaw_open、diff 0/0/5、pending 五项、闸 blocked_pending_receipts、回滚锚 send_flow `99068462`），本面把待装等待串成时间线，只报龄期不改判：当日账本信件按 ts_bj 排序逐封点名类别（指挥官令/令前实质/待装照记/装席令/敲门/心跳）并实算封间间隔，心跳/敲门/令前待装不清项；里程碑单列待装照记 LIUDI003、装席令 CMD007、敲门 CMD008/CMD009、末次实质 LIUDI、末次心跳；龄期分档为面标签（waiting <10 分 / knock_due 10–40 分 / report_due ≥40 分，自装席令起算），report_due 时刻与剩余分钟实算，只标待上报、不自动上报不销账；pending 五项逐项带 since=装席令时刻与龄期，回执队列空不清任何一项，演练过不等于已装席，execute 恒保留指挥官流水，销账信实存前 effective=false。

## 真跑（2026-12-21 01:14:17+08:00，只读真账本）
verdict=pending_timeline_pass_real_flaw_open，drill_pass=true、rollback_ok=true、production_touched=false；当日 mesh 15 件（CMD 10 / LIUDI 5，心跳不算回执；新到 LIUDI202612210005 心跳 01:10:20、CMD202612210010 防停摆敲门 01:13:55，均非实质回执），receipt_queue=[]，排除 15 封逐封点名；装席令 CMD007（00:31:17）已等 43.0 分钟，龄期档 **report_due**（阈值 01:11:17 已过 3.0 分钟，只标面标签）；末次实质 LIUDI003（00:29:16）静默 45.0 分钟，末次心跳 LIUDI005（01:10:20）只证存活不清项；diff matched 0 / partial 0 / missing_all 5，pending 五项（W4/W5/W6/销账信/生效旗）龄期逐项点名，install_gate=blocked_pending_receipts，closure_letter_id=null，四生效旗全 false，effective=false；整包 manifest 55 件 / 345,418B（demo 实跑快照口径）。回执未到不冒充已装席，也不等于未开工。

## 边界
真账本只读，不发信不 push、不部署、零 D1、零新凭证；本地样机派生面不等于母舰驾驶舱生产接线。装席回执三数实数、流水首封、CMD006 专属回执、头像恢复亲眼实证未到前，不冒充两席同装生效/已恢复白天打法。判定 2026-12-25，脑登记待 embedding，通话 OFF_RESERVED，聊天 polling_2min，realtime_claim=false。本线已空，可立刻补位。
