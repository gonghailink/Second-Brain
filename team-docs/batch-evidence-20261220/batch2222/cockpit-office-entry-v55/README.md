# 驾驶舱办公入口 v55 验收销账样机 v2 (batch2222)

判定**验收销账 v2 样机过 / 五敲四心跳逐封排除点名永不入队永不作验收源、真账本三卡全缺验收拒收逐项点名、末次心跳在末敲之前不冒充已回应第五敲、装席闸 blocked_pending_receipts 五项 pending、对齐两案 blocked、装席回执未到 flaw 未闭合 / 未部署**，测试 **6/6 过**（本席实跑 unittest，50.4s），凭证扫描 0 真命中（命中仅测试禁用词表本身）。

## 实物
- `cockpit_entry_v55.py` 13,003B `34c26be2…`（验收销账 v2 面 + 五敲扩围，本版新）
- `test_cockpit_entry_v55.py` 7,849B `3a8402a4…`，6/6（空队列五敲拒收点名、敲门/心跳永不作验收源、部分通过不清项、三卡齐草案 only + 指挥官闸 + 首封不一致、cross_check_v48 对平 + 真账本面、源码无凭证）
- `demo-output.json` 24,485B `c377ac94…`（真账本只读实跑）
- v54 及链原样带入哈希对平：v54 10,868B `73af1194…`、send_flow 17,488B `99068462…` 等，本包共 73 件（与 v54 包 diff 仅新增 v55 代码+测试、demo 刷新、README 更新，其余逐件一致；demo 内 manifest 快照口径）

## 口径
承 batch2192 v54 装席回执队列 v2（receipt_queue_v2_pass_real_flaw_open、四敲四心跳逐封排除、队深 0、pending 五项、report_due 面标、回滚锚 99068462，CMD012 当时以 commander_command_not_receipt 排除、五敲扩围明留下一版）与 batch2026 v48 验收销账（三卡逐卡验收、只出草案不发信），本面把验收销账升级 v2 并做五敲点名扩围：五敲 CMD008/009/010/011/012 单列 knock_never_queued / knock_never_acceptance_source，四心跳单列 heartbeat_never_queued / heartbeat_never_acceptance_source，敲门/心跳即使被误塞进 receipt_ids 或被误引为卡回执信也逐封点名拒收，永不入队、永不作验收源、不清项不重置空置龄期；五敲口径下末敲为 CMD012（01:52:52），末次心跳 LIUDI006（01:41:24）在末敲之前，heartbeat_after_last_knock_v2 按五敲实算，不拿四敲旧口径冒充已回应第五敲；三卡 W4 唤醒三数 / W5 格式三数+首封 / W6 CMD006 确认逐卡验收承 v48 不放松（回执信须在队列内、指挥官须亲读原文、三数须核实、W5 首封 id 须与回执信 id 一致），缺卡/未亲读/三数未核/首封不一致逐项点名拒收，部分通过只照记不清 pending 不翻旗；三卡全过才出销账信草案（draft only、sent=false），草案不等于销账，销账信经指挥官流水实发并实存账本前 effective=false、四生效旗不翻；验收只认指挥官，非指挥官裁决拒收；与 v48 并排对账 cross_check_v48，状态/逐卡 accepted/队深/草案有无须对平，差只许是五敲可见性扩围，严口径以 v55 为准；对照段1 matched 不垫段2–5，队列/时间线过不等于已装席，execute 恒保留指挥官流水，本面不自动验收不自动发信。

## 真跑（2026-12-21 01:58:56+08:00，只读真账本）
verdict=acceptance_closure_v2_pass_real_flaw_open，queue_verdict=receipt_queue_v2_pass_real_flaw_open，timeline_verdict=pending_timeline_v2_pass_real_flaw_open，drill_verdict=install_drill_v2_pass_real_flaw_open，current_stage=waiting_receipt；当日 mesh 18 件（CMD 12 / LIUDI 6＝心跳4+实质2），排除 18 封永不入队、队深 0、队首 null；五敲 CMD008/009/010/011/012 逐封排除点名、四心跳逐封排除点名，末敲 CMD012 距今 6.1 分钟，末次心跳 LIUDI006 距今 17.5 分钟且在末敲之前（heartbeat_after_last_knock_v2=false）；验收 status=acceptance_refused_incomplete，accepted 0/3，problems 三项逐卡 missing_receipt_letter（W4/W5/W6），无草案；队列空置 87.7 分钟（自 CMD007 00:31:17）龄期档 **report_due**（report_due_at 01:11:17，超出 47.7 分钟，只标面标签），末次实质 LIUDI003（00:29:16）静默 89.7 分钟；槽位 W4/W5/W6=waiting_in_queue、closure_letter/effective_flags=blocked_by_dependency，五项全 pending，next_action=wait_liudi_first_flow_receipt；cross_check_v48 diffs=[]、acceptance_aligned_with_v48=true（v48 未单列敲门心跳，v55 五敲四心跳逐封点名）；对照五段段1 matched、段2 missing_all、段3 partial、段4 missing_all、段5 missing_all（closure_letter_id=null、effective=false），contrast diff matched1/partial1/missing_all3/violated0，base diff matched0/partial0/missing_all5；install_gate=blocked_pending_receipts，对齐两案均 blocked_pending_receipts；回滚锚 send_flow `99068462` 对平 ok；整包 manifest 73 件 / 471,844B（demo 实跑快照口径）。回执未到不冒充已装席，也不等于未开工。

## 边界
真账本只读，不发信不 push、不部署、零 D1、零新凭证；本地样机派生面不等于母舰驾驶舱生产接线，验收面通不等于两席同装生效。装席回执三数实数、流水首封、CMD006 专属回执、头像恢复亲眼实证未到前，不冒充已恢复白天打法。判定 2026-12-25，脑登记待 embedding，通话 OFF_RESERVED，聊天 polling_2min，realtime_claim=false。本线已空，可立刻补位。
