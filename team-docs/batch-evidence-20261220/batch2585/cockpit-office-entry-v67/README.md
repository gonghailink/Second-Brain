# 驾驶舱办公入口 v67 装席面 v5 待装时间线 v4（batch2585）

判定：**装席面 v5 时间线 v4 样机过 / 十敲 CMD008–017 六心跳逐封点名永不入队永不作验收源、CMD018 裁定信单列点名不是第十一敲只销 CMD013/014 两敲门不清装席项、CMD015/016/017 仍待回、LIUDI007 覆盖事件两版照记不清装席项、施工中新到 LIUDI008 心跳只证存活不清项、对照 v4 matched1/partial3/missing_all4/violated0、真链 waiting_receipt 队深 0、装席清单五项 pending 装席闸 blocked、对齐两案 blocked、装席回执未到 flaw 未闭合 / 未部署**，测试 **11/11 过**（本席实跑 unittest，65.5s；docstring 补 LIUDI008 点名后定向复跑 3/3），凭证扫描 0 真命中。

## 实物

- `cockpit_entry_v67.py` 14,587B sha256 `77aedd54…`（装席面 v5 时间线 v4 + CMD018 裁定点名，本版新）
- `test_cockpit_entry_v67.py` 8,190B `8d6ae12b…`，11/11（十敲裁定分类、CMD018 非敲不清装席、LIUDI007 覆盖事件、龄期分档、静默三口径并排、CMD019 beyond 清空、裁定缺席点名判、敲门缺封点名判、cross_check_v60 只差可见性+裁定点名、真账本装席面、源码无凭证）
- `demo-output.json` 106,924B `a6dddad4…`（真账本只读实跑，03:34:14 生成，含 LIUDI008）
- v66 及链原样带入哈希对平：v66 13,528B `d47590a9…`、send_flow 17,488B `99068462…` 等，本包共 97 件（与 v66 包 diff 仅新增 v67 代码+测试、demo 刷新、README 更新，其余逐件一致；demo 内 manifest 快照口径 97 件 / 821,849B，README 更新后整包字节以实物为准）

## 口径

承 batch2558 v66 装席演练 v4（CMD018 裁定信单列点名不是第十一敲、十敲五心跳逐封点名、清单五项 pending、对齐两案 blocked、回滚锚 99068462）与 batch2357 v60 待装时间线 v3（八敲时代龄期分档），本面把时间线升级 v4：当日信件按 ts_bj 排序逐封点名类别、封间间隔实算，十敲单列 knock_not_receipt、CMD018 单列 ruling_letter_not_knock、CMD019 起 beyond 点名照记不清项，心跳/令前待装永不入队永不作验收源。装席令后龄期分档 waiting <10 分 / knock_due 10–40 分 / report_due ≥40 分只标面不自动上报不销账；pending 五项带 since=装席令时刻龄期，裁定六件待回带 since=裁定时刻龄期，队列空不清任何一项。与 v60 并排 cross_check_v60，事件差只许 CMD016/017 敲门可见性扩围与 CMD018 裁定点名新增，装席令龄期对平，严口径以 v67 为准。

## CMD018 裁定点名（亲读原文照记）

- **CMD202612210018**（03:19:37，1,580B `7bfc5e22…`，提交 `5f78e3cf`，switch_word=销账，reply LIUDI007）：指挥官销账+裁定信，**不是第十一敲**，单列 ruling_letter，永不入队永不作验收源。它只销 CMD013/CMD014 两敲门；CMD015/016/017 三敲未被 LIUDI007 覆盖（写于 02:22 早于三敲）仍待回。心跳同号覆盖偏差照记，心跳脚本须修取号前查同号跳号、修完回实数；装席不用等裁定、现在装。裁定信本身不清装席清单任何一项：装席三数、首封 id、CMD006 五项、心跳脚本跳号修复实数、主席亲自实物、头像具体带队内容六件回执仍待，时间线面逐项带裁定龄期照记。
- **LIUDI007 覆盖事件**：实质版 ts 02:22:30、03:15:35 推仓（`f80e60c6`，1,409B）3 秒后被同号心跳版覆盖（`f59233df`，HEAD 520B ts 02:22:36）；实质版以 git 历史为准只销两敲门，HEAD 心跳版只证存活，两版都不清装席项，验收须读历史提交不只读 HEAD。
- **LIUDI202612210008**（施工中新到，ts 03:31:35，提交 `f0518954`）：自动心跳「六弟在跑，夜班线继续」，只证存活，不是装席回执、不清项、不销敲；心跳由此六封。取号 008 承实质/心跳同号 007 之后，心跳实质分号仍待对齐照记。

## 真跑（2026-12-21 03:34:14+08:00，只读真账本）

verdict=pending_timeline_v4_pass_real_flaw_open，drill_verdict=install_drill_v4_pass_real_flaw_open，current_stage=waiting_receipt，effective=false；当日 mesh 26 件（CMD 18 / LIUDI 8，心跳 6+实质 2 现行版口径，LIUDI007 实质版在 git 历史），事件线 26 封、排除 26 封、队深 0；十敲逐封点名齐、六心跳逐封点名齐，ruling_named=true、ruling_is_knock=false、ruling_clears_install_items=false、beyond_ruling_scope=[]；装席令后龄期 183.0 分钟档 report_due，裁定后龄期 14.6 分钟；实质静默三口径并排照记不混算：HEAD ts 口径 185.0 分钟（末次实质 LIUDI003）、历史 ts 口径 71.7 分钟（LIUDI007 实质版 ts 02:22:30）、历史推仓口径 18.7 分钟（03:15:35 推仓）；末次心跳 LIUDI008 在末敲 CMD017 之后，只刷新存活不清项；对照 v4 matched1/partial3/missing_all4/violated0（LIUDI008 到仓后口径，与 v66 时 matched2/partial2 并排照记）；cross_check_v60 龄期对平、差只 CMD016/017 可见性 + CMD018 裁定点名；装席清单五项全 pending（W4_wake_v9/W5_format_v8/W6_cmd006_night_like_day/closure_letter/effective_flags），install_gate=blocked_pending_receipts，对齐两案均 blocked_pending_receipts、decision=null。回执未到不冒充已装席，也不等于未开工；实质静默已过 40 分钟上报线，偏差入晨间包。

## 边界

真账本只读，不发信不 push、不部署、零 D1、零新凭证；本地样机派生面不等于母舰驾驶舱生产接线，时间线过不等于两席同装生效。装席回执三数实数、流水首封、CMD006 专属回执、心跳脚本跳号修复、头像恢复亲眼实证未到前，不冒充已恢复白天打法。判定 2026-12-25，脑登记待 embedding，通话 OFF_RESERVED，聊天 polling_2min，realtime_claim=false。本线已空，可立刻补位。
