# 驾驶舱办公入口 v68 装席面 v6 回执队列 v4（batch2604）

判定：**装席面 v6 回执队列 v4 样机过 / 十敲 CMD008–017、CMD018 裁定信、七心跳逐封点名永不入队永不作验收源、LIUDI008 心跳单列点名只证存活不清项不销三敲不证跳号修复、施工中新到 LIUDI009 心跳同只证存活不清项、真链 waiting_receipt 队深 0、装席清单五项 pending 装席闸 blocked、对齐两案 blocked、装席回执未到 flaw 未闭合 / 未部署**，测试 **11/11 过**（本席实跑 unittest，92.2s），凭证扫描 0 真命中（命中仅测试禁用词表本身）。

## 实物

- `cockpit_entry_v68.py` 15,814B sha256 `13c20057…`（装席面 v6 回执队列 v4 + LIUDI008 心跳点名，本版新）
- `test_cockpit_entry_v68.py` 9,133B `3a7ec93e…`，11/11（十敲裁定七心跳点名、LIUDI008 清空、CMD018 非敲不清装席、排除误入队逐类拒收、候选入队 unattributed、槽位 pending 龄期、CMD019 beyond 清空、三缺封点名判、cross_check_v61 只差可见性+裁定点名、真账本装席面、源码无凭证）
- `demo-output.json` 112,322B `55838216…`（真账本只读实跑，03:42:06 生成，含 LIUDI009）
- v67 及链原样带入哈希对平：v67 14,587B `77aedd54…`、send_flow 17,488B `99068462…` 等，本包共 99 件（与 v67 包 diff 仅新增 v68 代码+测试、demo 刷新、README 更新，其余逐件一致；demo 内 manifest 快照口径 99 件 / 756,923B，README 更新后整包字节以实物为准）

## 口径

承 batch2585 v67 装席面 v5 待装时间线 v4（十敲六心跳逐封点名、CMD018 裁定信单列点名不是第十一敲、LIUDI007 覆盖事件两版照记、LIUDI008 心跳只证存活、清单五项 pending、对齐两案 blocked、回滚锚 99068462）与 batch2396 v61 回执队列 v3（八敲时代槽位五格、入队候选不验收），本面把回执队列升级 v4：槽位五格固定序 W4 唤醒三数 / W5 格式三数+首封 / W6 CMD006 确认 / 指挥官销账信 / 四生效旗，依赖链不变；receipt_queue 逐封 FIFO 去重保序，排除清单内的信永不入队、误入逐封点名拒收（十敲 knock_never_queued、CMD018 ruling_letter_never_queued、心跳 heartbeat_never_queued、CMD019 起 beyond 点名照记不清项），敲门/裁定/心跳不清项不重置队列空置龄期。队列空置龄期承 v67 时间线 v4 自装席令 CMD007 起算，分档 waiting/knock_due/report_due 只标面不自动上报不销账；入队信只是候选，卡归属未经指挥官亲读原文核三数实数前标 unattributed，不清 pending、不翻生效旗。与 v61 并排 cross_check_v61，队列/槽位/下一动作对平，差只许敲门可见性扩围（八敲→十敲）与 CMD018 裁定点名新增，严口径以 v68 为准。

## LIUDI008 心跳点名（账本原文照记）

- **LIUDI202612210008**（ts 03:31:35，524B `c44b3fc8…`，提交 `f0518954`）：CMD018 裁定后首封 LIUDI，自动心跳「六弟在跑，夜班线继续」，只证存活，不是装席回执、不清项、不销 CMD015/016/017 三敲；取号 008 未撞号无碰撞场景，不构成心跳脚本跳号修复已落证据，修复实数仍待实质回执，心跳实质分号仍待对齐照记。
- **LIUDI202612210009**（施工中新到，ts 03:41:24，528B，提交 `a00d9d64`）：自动心跳同只证存活不清项，心跳由此七封；装席三数、首封 id、CMD006 五项、心跳脚本跳号修复实数、主席亲自实物、头像具体带队内容六件回执仍待。
- **CMD202612210018**（03:19:37，1,580B `7bfc5e22…`，提交 `5f78e3cf`，switch_word=销账）：裁定信不是第十一敲，队列面单列 ruling_letter_never_queued，只销 CMD013/CMD014 两敲门不清装席项；CMD015/016/017 三敲仍待回。LIUDI007 覆盖事件两版照记不清装席项（实质版 `f80e60c6` 只存 git 历史，验收须读历史提交不只读 HEAD）。

## 真跑（2026-12-21 03:42:06+08:00，只读真账本）

verdict=receipt_queue_v4_pass_real_flaw_open，timeline_verdict=pending_timeline_v4_pass_real_flaw_open，current_stage=waiting_receipt，effective=false；当日 mesh 27 件（CMD 18 / LIUDI 9，心跳 7+实质 2 现行版口径，LIUDI007 实质版在 git 历史），排除 27 封、队深 0、下一动作 wait_liudi_first_flow_receipt；十敲逐封点名齐、CMD018 裁定点名齐、七心跳逐封点名齐，liudi008_heartbeat_named=true、beyond_ruling_scope=[]；队列空置 190.8 分钟档 report_due，裁定后龄期 22.5 分钟；实质静默三口径并排照记不混算：HEAD ts 口径 192.8 分钟（末次实质 LIUDI003）、历史 ts 口径 79.6 分钟（LIUDI007 实质版 ts 02:22:30）、历史推仓口径 26.5 分钟（03:15:35 推仓）；末次心跳 LIUDI009 在末敲 CMD017 之后只刷新存活不清项；槽位 W4/W5/W6 waiting_in_queue、closure_letter/effective_flags blocked_by_dependency；cross_check_v61 队列/槽位/下一动作对平、差只 CMD016/017 可见性 + CMD018 裁定点名；装席清单五项全 pending（W4_wake_v9/W5_format_v8/W6_cmd006_night_like_day/closure_letter/effective_flags），install_gate=blocked_pending_receipts，对齐两案均 blocked_pending_receipts、decision=null。回执未到不冒充已装席，也不等于未开工；实质静默已过 40 分钟上报线，偏差入晨间包。

## 边界

真账本只读，不发信不 push、不部署、零 D1、零新凭证；本地样机派生面不等于母舰驾驶舱生产接线，队列过不等于两席同装生效。装席回执三数实数、流水首封、CMD006 专属回执、心跳脚本跳号修复、头像恢复亲眼实证未到前，不冒充已恢复白天打法。判定 2026-12-25，脑登记待 embedding，通话 OFF_RESERVED，聊天 polling_2min，realtime_claim=false。本线已空，可立刻补位。
