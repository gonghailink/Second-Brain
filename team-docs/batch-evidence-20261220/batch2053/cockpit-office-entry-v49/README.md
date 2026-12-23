# 驾驶舱办公入口 v49 全链演示样机 (batch2053)

判定**全链演示样机过 / 真链停在 waiting_receipt、装席回执未到 flaw 未闭合 / 未部署**，测试 **7/7 过**（本席实跑 unittest，48.6s），凭证扫描 0 真命中（唯一命中为测试禁用词表本身）。

## 实物
- `cockpit_entry_v49.py` 6,976B `35eae9e5…`（全链演示面，本版新）
- `test_cockpit_entry_v49.py` 3,070B `cc2dc01d…`，7/7（演示五段全过、段序锁定、阶段定位 waiting/queued/draft/closed 四档、真账本全链面、源码无凭证）
- `demo-output.json` 14,845B `14d6f65d…`（真账本只读实跑）
- v48 及链原样带入哈希对平：v48 6,442B `c2792cda…`、send_flow 17,488B `99068462…` 等，本包共 61 件（与 v48 包 diff 仅新增 v49 代码+测试、demo 刷新、README 更新，其余逐件一致；demo 内 manifest 快照口径）

## 口径
承 batch2026 v48 验收销账（acceptance_closure_pass_real_flaw_open、队深 0、pending 五项、report_due 面标），本面把时间线/回执队列/验收/销账草案/销账生效串成一条可演示全链，只演示不发信：合成演示逐段走通五段——待装照记/心跳/敲门排除永不入队 → 回执入队只是候选不清项不翻旗 → 未亲读原文验收拒收逐项点名无草案 → 三卡全过只出销账草案（draft_only、sent=false、effective=false、pending 不清）→ 销账信实存且 pending 清空才 closed/effective；每段断言 pending 不被提前清、生效不被提前翻，任一段失败 demo_pass=false 点名。演示信 id 带 DEMO 永不入真账本，演示走通不等于真回执到齐。真账本面定位当前阶段（waiting_receipt / queued_awaiting_acceptance / closure_draft_ready / closed），只标面标签，不自动验收不自动发信，execute 恒保留指挥官流水。

## 真跑（2026-12-21 01:29:00+08:00，只读真账本）
verdict=full_chain_pass_real_flaw_open，current_stage=waiting_receipt，合成演示五段全 ok；当日 mesh 15 件（CMD 10 / LIUDI 5，心跳不算回执），receipt_queue=[] 队深 0，排除 15 封永不入队，acceptance=acceptance_refused_incomplete，三卡逐项点名 missing_receipt_letter（W4/W5/W6），closure_letter_draft=null；装席令 CMD007（00:31:17）已等 57.7 分钟龄期档 **report_due**（只标面标签），末次实质 LIUDI003 静默 59.7 分钟，末次心跳 LIUDI202612210005 只证存活不清项，末封 CMD202612210010 第三敲待回；diff matched 0 / partial 0 / missing_all 5，pending 五项全未清，install_gate=blocked_pending_receipts，closure_letter_id=null，四生效旗全 false，effective=false；整包 manifest 61 件 / 379,378B（demo 实跑快照口径）。回执未到不冒充已装席，也不等于未开工。

## 边界
真账本只读，不发信不 push、不部署、零 D1、零新凭证；本地样机派生面不等于母舰驾驶舱生产接线。装席回执三数实数、流水首封、CMD006 专属回执、头像恢复亲眼实证未到前，不冒充两席同装生效/已恢复白天打法。判定 2026-12-25，脑登记待 embedding，通话 OFF_RESERVED，聊天 polling_2min，realtime_claim=false。本线已空，可立刻补位。
