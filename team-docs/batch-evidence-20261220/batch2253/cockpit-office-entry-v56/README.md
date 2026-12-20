# 驾驶舱办公入口 v56 全链演练样机 v2 (batch2253)

判定**全链演练 v2 样机过 / 合成七段全通、五敲四心跳逐封排除点名永不入队永不作验收源、末次心跳在第五敲之前不冒充已回应第五敲、真账本阶段 waiting_receipt 三卡全缺、装席闸 blocked_pending_receipts 五项 pending、对齐两案 blocked、装席回执未到 flaw 未闭合 / 未部署**，测试 **6/6 过**（本席实跑 unittest，64.2s），凭证扫描 0 真命中（命中仅测试禁用词表本身）。

## 实物
- `cockpit_entry_v56.py` 13,204B `446ff9e2…`（全链演练 v2 面 + 五敲扩围，本版新）
- `test_cockpit_entry_v56.py` 4,181B `18912878…`，6/6（七段全通五敲四心跳点名、段序、阶段定位四档、cross_check_v49 对平、真账本面、源码无凭证）
- `demo-output.json` 26,983B `e21c9a17…`（真账本只读实跑）
- v55 及链原样带入哈希对平：v55 13,003B `34c26be2…`、send_flow 17,488B `99068462…` 等，本包共 75 件（与 v55 包 diff 仅新增 v56 代码+测试、demo 刷新、README 更新，其余逐件一致；demo 内 manifest 快照口径）

## 口径
承 batch2222 v55 验收销账 v2（acceptance_closure_v2_pass_real_flaw_open、五敲四心跳逐封排除、队深 0、pending 五项、report_due 面标、回滚锚 99068462）与 batch2053 v49 全链演示（五段合成演示、只认两敲时代队列/验收），本面把全链演练升级 v2、五敲点名扩围贯穿全链：合成演示七段逐段走通——五敲 CMD008/009/010/011/012 与四心跳+令前待装永不入队逐封点名（knock_never_queued / heartbeat_never_queued）→ 回执入队只是候选不清项 → 第五敲/心跳误引为验收源逐封拒收点名（knock_never_acceptance_source / heartbeat_never_acceptance_source）→ 未亲读验收拒收 → 三卡全过只出销账草案（draft_only、sent=false、effective=false）→ 末次心跳在第五敲之前不冒充已回应第五敲 → 销账信实存且 pending 清空才 closed/effective；每段断言 pending 不被提前清、四生效旗不被提前翻，任一段失败 demo_pass=false 点名。五敲口径与四敲旧口径并排照记：时间线 v2（四敲）末次心跳在末敲之后只刷新存活，五敲口径末次心跳 LIUDI006（01:41:24）在第五敲 CMD012（01:52:52）之前、heartbeat_after_last_knock_v2=false，不拿旧口径冒充已回应第五敲，两口径都不清项不销敲。真账本阶段定位承 v49（waiting_receipt / queued_awaiting_acceptance / closure_draft_ready / closed）只标面标签；与 v49 并排对账 cross_check_v49，演示通过/生效旗/阶段定位须对平，差只许五敲可见性扩围（演示五段扩七段），严口径以 v56 为准；对照段1 matched 不垫段2–5，演练过不等于已装席，execute 恒保留指挥官流水，本面不自动验收不自动发信。

## 真跑（2026-12-21 02:04:49+08:00，只读真账本）
verdict=full_chain_v2_pass_real_flaw_open，acceptance_verdict=acceptance_closure_v2_pass_real_flaw_open，queue_verdict=receipt_queue_v2_pass_real_flaw_open，timeline_verdict=pending_timeline_v2_pass_real_flaw_open，drill_verdict=install_drill_v2_pass_real_flaw_open，current_stage=waiting_receipt；当日 mesh 19 件（CMD 13 / LIUDI 6＝心跳4+实质2，施工中新到 CMD202612210013 02:03:48，以 commander_command_not_receipt 排除永不入队不清项，六敲点名扩围留下一版，不冒充已扩），排除 19 封永不入队、队深 0、队首 null；合成演示七段全通 demo_pass=true、failures=[]，五敲四心跳逐封点名；五敲口径末敲 CMD012 距今 12.0 分钟，末次心跳 LIUDI006 距今 23.4 分钟且在第五敲之前（heartbeat_after_last_knock_v2=false；时间线四敲口径 heartbeat_after_last_knock=true 只刷新存活，两口径并排照记）；验收 status=acceptance_refused_incomplete，accepted 0/3，problems 三项逐卡 missing_receipt_letter（W4/W5/W6），无草案；队列空置 93.5 分钟（自 CMD007 00:31:17）龄期档 **report_due**（report_due_at 01:11:17，超出 53.5 分钟，只标面标签），末次实质 LIUDI003（00:29:16）静默 95.6 分钟；槽位 W4/W5/W6=waiting_in_queue、closure_letter/effective_flags=blocked_by_dependency，五项全 pending，next_action=wait_liudi_first_flow_receipt；cross_check_v49 diffs=[]、full_chain_aligned_with_v49=true（v49 演示五段、v56 七段五敲点名），cross_check_v48 diffs=[]、acceptance_aligned_with_v48=true；对照五段段1 matched、段2 missing_all、段3 partial、段4 missing_all、段5 missing_all（closure_letter_id=null、effective=false），contrast diff matched1/partial1/missing_all3/violated0，base diff matched0/partial0/missing_all5；install_gate=blocked_pending_receipts，对齐两案均 blocked_pending_receipts；回滚锚 send_flow `99068462` 对平 ok；整包 manifest 75 件 / 489,379B（demo 实跑快照口径）。回执未到不冒充已装席，也不等于未开工。

## 边界
真账本只读，不发信不 push、不部署、零 D1、零新凭证；本地样机派生面不等于母舰驾驶舱生产接线，演练面通不等于两席同装生效。装席回执三数实数、流水首封、CMD006 专属回执、头像恢复亲眼实证未到前，不冒充已恢复白天打法。判定 2026-12-25，脑登记待 embedding，通话 OFF_RESERVED，聊天 polling_2min，realtime_claim=false。本线已空，可立刻补位。
