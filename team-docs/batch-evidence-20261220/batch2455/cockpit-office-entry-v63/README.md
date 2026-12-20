# 驾驶舱办公入口 v63 全链演示 v3（batch2455）

判定：**全链演示 v3 样机过 / 八段合成演示逐段走通、九敲四心跳逐封点名永不入队永不作验收源、第十敲 beyond 点名不清项、真链 waiting_receipt 队深 0、真验收拒收 incomplete 三卡全缺、装席闸 blocked_pending_receipts 五项 pending、对齐两案 blocked、装席回执未到 flaw 未闭合 / 未部署**，测试 **8/8 过**（本席实跑 unittest，86.8s），凭证扫描 0 真命中（命中仅测试禁用词表本身）。

## 实物

- `cockpit_entry_v63.py` 12,785B sha256 `03ae7152…`（全链演示 v3 面 + 九敲扩围，本版新）
- `test_cockpit_entry_v63.py` 5,364B `dd9c448a…`，8/8（八段九敲演示、第九敲/心跳永不作源、第十敲 beyond 永不入队永不作源、缺第九敲点名、cross_check_v56 只差可见性、阶段定位四态、真账本全链面、源码无凭证）
- `demo-output.json` 70,868B `f685be67…`（真账本只读实跑，70.2s）
- v62 及链原样带入哈希对平：v62 18,401B `6450c800…`、send_flow 17,488B `99068462…` 等，本包共 89 件（与 v62 包 diff 仅新增 v63 代码+测试、demo 刷新、README 更新，其余逐件一致；demo 内 manifest 快照口径 89 件 / 643,867B）

## 口径

承 batch2424 v62 验收销账 v3（九敲 CMD008–016 四心跳逐封点名永不入队永不作验收源、真验收拒收 incomplete 三卡全缺、队深 0、清单五项全 pending、report_due 面标、回滚锚 99068462）与 batch2253 v56 全链演练 v2（七段合成演示、只认五敲时代队列/验收），本面把全链演示升级 v3、九敲点名扩围贯穿全链：合成演示八段逐段走通——九敲四心跳+令前待装永不入队逐封点名 → 回执入队只是候选不清项 → 第九敲/心跳误引为验收源逐封拒收 → 第十敲 beyond 九敲面点名永不入队永不作验收源 → 未亲读验收拒收逐项点名 → 三卡全过只出销账草案（draft_only、sent=false、effective=false）→ 末次心跳在第九敲之前不冒充已回应第九敲 → 销账信实存且 pending 清空才 closed/effective；每段断言 pending 不被提前清、四生效旗不被提前翻，任一段失败 demo_pass=false 点名。CMD016（02:45:25 第九敲，其标题自称本事件第 5 轮，与自 CMD008 起算第九敲口径并排照记不混）在 v61 队列面只作 beyond 点名，本面与前八敲同列单列；第十敲起 beyond_nine 点名照记永不入队不清项、不冒充已扩围。九敲口径末次心跳 LIUDI006（01:41:24）在第九敲 CMD016（02:45:25）之前，heartbeat_after_last_knock=false，不拿旧口径冒充已回应第九敲。真账本面定位当前阶段承 v49/v56：队空=waiting_receipt、队非空未验收=queued_awaiting_acceptance、草案就绪=closure_draft_ready、销账实存=closed；阶段定位只标面标签，不自动验收不自动发信。与 v56 并排 cross_check_v56，演示通过/生效旗须对平，差只许九敲可见性扩围（演示七段扩八段、敲数 5→9 差 CMD013/014/015/016），严口径以 v63 为准；演示过不等于真回执到齐，演示信 id 带 DEMO 永不入真账本。

## 真跑（2026-12-21 03:00:50+08:00，只读真账本，70.2s）

verdict=full_chain_v3_pass_real_flaw_open，acceptance/queue/timeline/drill/pack/contrast 承前 flaw_open，current_stage=waiting_receipt；当日 mesh 22 件（CMD 16 / LIUDI 6＝心跳 4+实质 2，无新 LIUDI，CMD007–016 实质回执均未到），排除 22 封、队深 0、队首空，九敲 CMD008–016 逐封点名齐、四心跳齐、beyond_nine 空；合成演示八段全过 demo_pass=true，cross_check_v56 对平、段数 7→8、敲数 5→9 差只 CMD013–016 可见性；验收 status=acceptance_refused_incomplete、accepted_card_count=0，三卡 problems 逐项 missing_receipt_letter（W4/W5/W6），无销账草案；队列空置 149.6 分钟档 **report_due**（只标面），末次实质 LIUDI003 静默 151.6 分钟（时间线口径自 ts 00:29:16 起算），距第九敲 CMD016（02:45:25）15.4 分钟（九敲口径；承前八敲时间线距 CMD015 35.9 分钟并排照记不混），距末次心跳 LIUDI006（01:41:24）79.4 分钟，heartbeat_after_last_knock=false；槽位 W4/W5/W6 waiting_in_queue、closure_letter/effective_flags blocked_by_dependency，下一动作 wait_liudi_first_flow_receipt；对照 matched2/partial2/missing_all3/violated0；装席清单五项全 pending（W4/W5/W6/closure_letter/effective_flags），install_gate=blocked_pending_receipts，对齐两案均 blocked_pending_receipts；演练 drill_pass=true、rollback_ok=true、production_touched=false，回滚锚 send_flow `99068462` 对平。回执未到不冒充已装席，也不等于未开工。

## 边界

真账本只读，不发信不 push、不部署、零 D1、零新凭证；本地样机派生面不等于母舰驾驶舱生产接线，全链演示通不等于两席同装生效。装席回执三数实数、流水首封、CMD006 专属回执、头像恢复亲眼实证未到前，不冒充已恢复白天打法。判定 2026-12-25，脑登记待 embedding，通话 OFF_RESERVED，聊天 polling_2min，realtime_claim=false。本线已空，可立刻补位。
