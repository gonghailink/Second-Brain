# 驾驶舱办公入口 v66 装席演练 v4（batch2558）

判定：**装席演练 v4 样机过 / 演练四步全通（预检回滚锚、暂存逐件复核、编译自测、回滚原包不变）故障注入损坏/缺件均抓出、CMD018 裁定信单列点名不是第十一敲只销 CMD013/014 两敲门不清装席项、十敲 CMD008–017 五心跳逐封点名永不入队永不作验收源、对照 v4 matched2/partial2/missing_all4/violated0、真链 waiting_receipt 队深 0、真验收拒收 incomplete、装席清单五项 pending 装席闸 blocked、对齐两案 blocked、装席回执未到 flaw 未闭合 / 未部署**，测试 **11/11 过**（本席实跑 unittest，79.3s），凭证扫描 0 真命中（命中仅格式拦截正则词表本身）。

## 实物

- `cockpit_entry_v66.py` 13,528B sha256 `d47590a9…`（装席演练 v4 面 + CMD018 裁定点名，本版新）
- `test_cockpit_entry_v66.py` 7,248B `d5926f89…`，11/11（演练全通、故障注入损坏抓出、故障注入缺件抓出、十敲裁定事实、CMD018 非敲不清装席、CMD019 beyond 清空、裁定缺席点名判、清单五 pending 闸 blocked、cross_check_v59 只差可见性、真账本演练面、源码无凭证）
- `demo-output.json` 90,002B `63c563a3…`（真账本只读实跑，03:27:49 生成）
- v65 及链原样带入哈希对平：v65 13,189B `8022bc22…`、send_flow 17,488B `99068462…` 等，本包共 95 件（与 v65 包 diff 仅新增 v66 代码+测试、demo 刷新、README 更新，其余逐件一致；demo 内 manifest 快照口径 94 件 / 703,278B，README 更新后整包字节以实物为准）

## 口径

承 batch2515 v65 最终包草案 v4（十敲五心跳逐封点名、对照 v4 matched2/partial2/missing_all4/violated0、真链 waiting_receipt、pending 五项、回滚锚 99068462）与 batch2336 v59 装席演练 v3（暂存复核编译回滚、故障注入须抓出），本面在草案 v4 之上做装席演练 v4，只在临时目录演练、永不碰生产流水：预检回滚锚对平 + manifest 核心件齐（v65 草案面 + v66 演练面 + send_flow），整包暂存逐件 bytes+sha256 复核，v65/v66 模块 py_compile 只编译不执行，删暂存后原包逐件哈希不变；暂存件损坏/缺件故障注入必须被复核抓出且回滚干净。真装席闸清单 pending 未清一律 blocked_pending_receipts 逐项点名，对齐两案（心跳序号分号、ledger_hint 扩枚举 vs 豁免）blocked 不裁定，对照 matched 段不垫 missing_all 段，演练过不等于已装席。与 v59 并排 cross_check_v59，演练四步/装席闸口径对平，差只许敲门可见性扩围（七敲→十敲差 CMD015/016/017）与 CMD018 裁定点名新增，严口径以 v66 为准。

## CMD018 裁定点名（亲读原文照记）

- **CMD202612210018**（03:19:37，1,580B `7bfc5e22…`，提交 `5f78e3cf`，switch_word=销账，reply LIUDI007）：指挥官销账+裁定信，**不是第十一敲**——v65 把它按 beyond_ten 点名照记，本版纠正口径单列 ruling_letter，永不入队永不作验收源。它只销 CMD013/CMD014 两敲门（LIUDI007 实质版 `f80e60c6` 回两敲、夜班 6 线在跑照记）；心跳同号覆盖偏差照记，心跳脚本须修取号前查同号跳号、修完回实数；「CMD006–012 待主会话裁定」裁定不用等、CMD007 装席令即裁定，唤醒 v9+格式 v8 现在装、首封用新流水、CMD006 五项逐项回。裁定信本身不清装席清单任何一项：装席三数、首封 id、CMD006 五项、心跳脚本跳号修复实数、主席亲自实物、头像具体带队内容六件回执仍待。CMD015/016/017 三敲未被 LIUDI007 覆盖（写于 02:22 早于三敲）仍待回；CMD019 起新信 beyond 点名照记不清项。

## 真跑（2026-12-21 03:27:49+08:00，只读真账本）

verdict=install_drill_v4_pass_real_flaw_open，draft_verdict=final_pack_draft_v4_pass_real_flaw_open，contrast_verdict=real_ledger_contrast_v4_pass_real_flaw_open，current_stage=waiting_receipt，effective=false；当日 mesh 25 件（CMD 18 / LIUDI 7，心跳 5+实质 2 现行版口径，LIUDI007 实质版在 git 历史），排除 25 封、队深 0、下一动作 wait_liudi_first_flow_receipt；演练 drill_pass=true、rollback_ok=true、production_touched=false，回滚锚 send_flow `99068462` 对平；十敲 CMD008–017 逐封点名齐、五心跳逐封点名齐，ruling_letter=CMD202612210018 点名齐、ruling_is_knock=false、ruling_clears_install_items=false、beyond_ruling_scope=[]；对照 v4 matched2/partial2/missing_all4/violated0，matched 段不垫 missing_all；cross_check_v59 对平、差只 CMD015–017 可见性 + CMD018 裁定点名；验收 status=acceptance_refused_incomplete、accepted_card_count=0，无销账草案；装席清单五项全 pending（W4_wake_v9/W5_format_v8/W6_cmd006_night_like_day/closure_letter/effective_flags），install_gate=blocked_pending_receipts，对齐两案均 blocked_pending_receipts、decision=null；时间线 substantive_silence 178.6 分钟（ts 口径自 LIUDI003 00:29:16 起算，推仓 00:30:47 口径约 177 分钟并排照记；LIUDI007 实质版被覆盖、现行版为心跳，时间线面未计其实质内容，口径差照记不混算）档 report_due 只标面。回执未到不冒充已装席，也不等于未开工（LIUDI007 实质版自述夜班 6 线在跑）；实质静默已过 40 分钟上报线，偏差入晨间包。

## 边界

真账本只读，不发信不 push、不部署、零 D1、零新凭证；本地样机派生面不等于母舰驾驶舱生产接线，演练过不等于两席同装生效。装席回执三数实数、流水首封、CMD006 专属回执、心跳脚本跳号修复、头像恢复亲眼实证未到前，不冒充已恢复白天打法。判定 2026-12-25，脑登记待 embedding，通话 OFF_RESERVED，聊天 polling_2min，realtime_claim=false。本线已空，可立刻补位。
