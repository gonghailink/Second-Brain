# 驾驶舱办公入口 v47 回执队列样机 (batch2003)

判定**回执队列样机过 / 装席回执未到 flaw 未闭合 / 未部署**，测试 **8/8 过**（本席实跑 unittest），凭证扫描 0 真命中（唯一命中为测试禁用词表本身）。

## 实物
- `cockpit_entry_v47.py` 6,899B `d5845fe3…`（回执队列面，本版新）
- `test_cockpit_entry_v47.py` 4,915B `bbbd9e3a…`，8/8（队空五槽等待/依赖阻塞、FIFO 去重保序、排除永不入队、到队不清项、卡归属未核、排空闭合、真账本队列面、源码无凭证）
- `demo-output.json` 12,522B `4919768d…`（真账本只读实跑）
- v46 及链原样带入哈希对平：v46 7,727B `e7d764a9…`、send_flow 17,488B `99068462…` 等，本包共 57 件（与 v46 包 diff 仅新增 v47 代码+测试、demo 刷新、README 更新，其余逐件一致；demo 内 manifest 快照口径）

## 口径
承 batch1985 v46 待装时间线（pending_timeline_pass_real_flaw_open、report_due 面标、diff 0/0/5、pending 五项、receipt_queue=[]），本面把装席回执等待做成队列面，只排队不验收不销账：槽位五格固定序（W4 唤醒三数 / W5 格式三数+首封 / W6 CMD006 确认 / 指挥官销账信 / 四生效旗），每格带期望证据、责任方与依赖（销账依赖 W4–W6 到齐、生效旗依赖销账，依赖未清标 blocked_by_dependency）；入队逐封 FIFO 去重保序、队首单列，排除清单内的信（心跳/敲门/令前待装/指挥官令）永不入队、误入逐封点名拒收；到队不等于验收，入队信只是候选，卡归属未经指挥官亲读原文核三数实数前标 unattributed，不清 pending、不翻生效旗、不销账；下一动作面标签队空=等六弟新流水首封回执、队非空=指挥官亲读原文后验收或退回，本面不自动验收不自动发信；龄期档承 v46 时间线只标面标签，execute 恒保留指挥官流水，销账信实存前 effective=false。

## 真跑（2026-12-21 01:19:21+08:00，只读真账本）
verdict=receipt_queue_pass_real_flaw_open，drill_pass=true、rollback_ok=true、production_touched=false；当日 mesh 15 件（CMD 10 / LIUDI 5，心跳不算回执），receipt_queue=[] 队深 0、队首 null、拒收 0、排除 15 封永不入队，next_action=wait_liudi_first_flow_receipt；五槽状态 W4/W5/W6=waiting_in_queue、closure_letter/effective_flags=blocked_by_dependency，pending 五项全未清；装席令 CMD007（00:31:17）已等 48.1 分钟龄期档 **report_due**（只标面标签），末次实质 LIUDI003 静默 50.1 分钟，末次心跳 LIUDI202612210005 只证存活不清项；diff matched 0 / partial 0 / missing_all 5，install_gate=blocked_pending_receipts，closure_letter_id=null，四生效旗全 false，effective=false；整包 manifest 57 件 / 357,382B（demo 实跑快照口径）。回执未到不冒充已装席，也不等于未开工。

## 边界
真账本只读，不发信不 push、不部署、零 D1、零新凭证；本地样机派生面不等于母舰驾驶舱生产接线。装席回执三数实数、流水首封、CMD006 专属回执、头像恢复亲眼实证未到前，不冒充两席同装生效/已恢复白天打法。判定 2026-12-25，脑登记待 embedding，通话 OFF_RESERVED，聊天 polling_2min，realtime_claim=false。本线已空，可立刻补位。
