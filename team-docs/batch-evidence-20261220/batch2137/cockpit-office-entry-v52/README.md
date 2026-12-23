# 驾驶舱办公入口 v52 装席演练样机 v2 (batch2137)

判定**装席演练 v2 样机过 / 暂存复核编译回滚全通、真装席闸 blocked_pending_receipts 五项 pending、对齐两案 blocked、装席回执未到 flaw 未闭合 / 未部署**，测试 **6/6 过**（本席实跑 unittest，57.2s），凭证扫描 0 真命中（命中仅各版测试禁用词表本身）。

## 实物
- `cockpit_entry_v52.py` 7,807B `ea6a2450…`（装席演练 v2 面，本版新）
- `test_cockpit_entry_v52.py` 3,152B `6239eabf…`，6/6（演练过+回滚、损坏注入抓出、缺件注入抓出、闸 blocked/ready、真账本演练面、源码无凭证）
- `demo-output.json` 9,507B `48aa87b6…`（真账本只读实跑）
- v51 及链原样带入哈希对平：v51 6,572B `1ff54a43…`、v50 9,870B `46ed73fb…`、send_flow 17,488B `99068462…` 等，本包共 67 件（与 v51 包 diff 仅新增 v52 代码+测试、demo 刷新、README 更新，其余逐件一致；demo 内 manifest 快照口径）

## 口径
承 batch2109 v51 最终包草案 v2（final_pack_draft_v2_pass_real_flaw_open、对照 diff matched1/partial1/missing_all3/violated0、真链 waiting_receipt、清单五项全 pending、report_due 面标），本面在草案 v2 之上做装席演练 v2，只在临时目录演练、永不碰生产流水：预检回滚锚对平+manifest 自洽才开演；整包暂存临时目录逐件 bytes+sha256 复核、漂移点名；演练内自测暂存件数对平、send_flow 哈希仍为回滚锚、v51 草案面模块在包内且暂存件 py_compile 可编译（只编译不执行）；回滚删暂存、原包逐件哈希演练前后不变，生产仍 v6 流水；故障注入损坏/缺件必须被复核抓出且回滚干净，不带病判过。真装席闸清单 pending 未清一律 blocked_pending_receipts 逐项点名，对齐两案（心跳序号分号、ledger_hint=heartbeat）同步 blocked 不裁定，对照段1 matched 不垫段2–5，演练过不等于已装席/同装生效，execute 恒保留指挥官流水，销账信实存前 effective=false。

## 真跑（2026-12-21 01:42:43+08:00，只读真账本）
verdict=install_drill_v2_pass_real_flaw_open，pack_verdict=final_pack_draft_v2_pass_real_flaw_open，current_stage=waiting_receipt；演练四步全 ok（precheck_rollback_anchor / stage_and_verify drift=[] / drill_selftest staged_compile_ok=true / rollback_original_untouched），drill_pass=true、production_touched=false；当日 mesh 16 件（CMD 11 / LIUDI 5，心跳不算回执，末封 CMD202612210011 第四敲待回），排除 16 封永不入队、队深 0；对照五段段1 matched、段2 missing_all、段3 partial、段4 missing_all、段5 missing_all（closure_letter_id=null、effective=false），contrast diff matched1/partial1/missing_all3/violated0，base diff matched0/partial0/missing_all5；装席清单五项全 pending（W4/W5/W6/closure_letter/effective_flags），install_gate=blocked_pending_receipts，对齐两案均 blocked_pending_receipts、decision=null；回滚锚 send_flow `99068462` 对平 ok；装席令 CMD007（00:31:17）已等 71.4 分钟龄期档 **report_due**（只标面标签）；整包 manifest 67 件 / 417,154B（demo 实跑快照口径）。回执未到不冒充已装席，也不等于未开工。

## 边界
真账本只读，不发信不 push、不部署、零 D1、零新凭证；本地样机派生面不等于母舰驾驶舱生产接线，演练路通不等于两席同装生效。装席回执三数实数、流水首封、CMD006 专属回执、头像恢复亲眼实证未到前，不冒充已恢复白天打法。判定 2026-12-25，脑登记待 embedding，通话 OFF_RESERVED，聊天 polling_2min，realtime_claim=false。本线已空，可立刻补位。
