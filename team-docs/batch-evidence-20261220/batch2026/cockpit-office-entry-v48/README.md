# 驾驶舱办公入口 v48 验收销账样机 (batch2026)

判定**验收销账样机过 / 装席回执未到 flaw 未闭合 / 未部署**，测试 **9/9 过**（本席实跑 unittest），凭证扫描 0 真命中（唯一命中为测试禁用词表本身）。

## 实物
- `cockpit_entry_v48.py` 6,442B `c2792cda…`（验收销账面，本版新）
- `test_cockpit_entry_v48.py` 5,570B `c1db5506…`，9/9（队空缺卡点名拒收、三卡全过只出草案、未亲读/三数未核拒收、首封不一致拒收、排除信永不验收、非指挥官拒收、销账信才闭合、真账本验收面、源码无凭证）
- `demo-output.json` 13,744B `a1e335c2…`（真账本只读实跑）
- v47 及链原样带入哈希对平：v47 6,899B `d5845fe3…`、send_flow 17,488B `99068462…` 等，本包共 59 件（与 v47 包 diff 仅新增 v48 代码+测试、demo 刷新、README 更新，其余逐件一致；demo 内 manifest 快照口径）

## 口径
承 batch2003 v47 回执队列（receipt_queue_pass_real_flaw_open、队深 0、pending 五项、report_due 面标），本面把队列候选推进到验收/销账草案，只出草案不发信不生效：三卡 W4 唤醒三数 / W5 格式三数+首封 / W6 CMD006 确认逐卡验收——回执信须在队列内（心跳/敲门/令前待装永不在队）、指挥官须亲读原文、三数须核实、W5 首封 id 须与回执信 id 一致；缺卡/未亲读/三数未核/首封不一致逐项点名拒收（acceptance_refused_incomplete），部分通过只照记不清 pending 不翻旗；三卡全过才出销账信草案（draft_only、sent=false），草案不等于销账，销账信经指挥官流水实发并实存账本前 effective=false、四生效旗不翻；验收只认指挥官，非指挥官裁决拒收，本面不自动验收不自动发信，execute 恒保留指挥官流水。

## 真跑（2026-12-21 01:24:04+08:00，只读真账本）
verdict=acceptance_closure_pass_real_flaw_open，drill_pass=true、rollback_ok=true、production_touched=false；当日 mesh 15 件（CMD 10 / LIUDI 5，心跳不算回执），receipt_queue=[] 队深 0，acceptance=acceptance_refused_incomplete，三卡逐项点名 missing_receipt_letter（W4/W5/W6），closure_letter_draft=null；装席令 CMD007（00:31:17）已等 52.8 分钟龄期档 **report_due**（只标面标签），末次实质 LIUDI003 静默 54.8 分钟，末次心跳 LIUDI202612210005 只证存活不清项；diff matched 0 / partial 0 / missing_all 5，pending 五项全未清，install_gate=blocked_pending_receipts，closure_letter_id=null，四生效旗全 false，effective=false；整包 manifest 59 件 / 369,523B（demo 实跑快照口径）。回执未到不冒充已装席，也不等于未开工。

## 边界
真账本只读，不发信不 push、不部署、零 D1、零新凭证；本地样机派生面不等于母舰驾驶舱生产接线。装席回执三数实数、流水首封、CMD006 专属回执、头像恢复亲眼实证未到前，不冒充两席同装生效/已恢复白天打法。判定 2026-12-25，脑登记待 embedding，通话 OFF_RESERVED，聊天 polling_2min，realtime_claim=false。本线已空，可立刻补位。
