# 驾驶舱办公入口 v50 真实账本对照样机 (batch2080)

判定**真实账本对照样机过 / 对照 diff matched1 partial1 missing_all3、装席回执未到 flaw 未闭合 / 未部署**，测试 **8/8 过**（本席实跑 unittest，51.8s），凭证扫描 0 真命中（唯一命中为测试禁用词表本身）。

## 实物
- `cockpit_entry_v50.py` 9,870B `46ed73fb…`（真实账本对照面，本版新）
- `test_cockpit_entry_v50.py` 5,673B `d105a057…`，8/8（waiting 对照 1/1/3、入队只 partial、草案 partial 不生效、销账五段全 matched、排除信入队 violated、心跳敲门 unexpected 点名、真账本对照面、源码无凭证）
- `demo-output.json` 17,769B `2ca57dbd…`（真账本只读实跑）
- v49 及链原样带入哈希对平：v49 6,976B `35eae9e5…`、send_flow 17,488B `99068462…` 等，本包共 63 件（与 v49 包 diff 仅新增 v50 代码+测试、demo 刷新、README 更新，其余逐件一致；demo 内 manifest 快照口径）

## 口径
承 batch2053 v49 全链演示（full_chain_pass_real_flaw_open、真链 waiting_receipt、队深 0、pending 五项、report_due 面标），本面把合成演示五段期望与真账本实况逐段对照，只报 diff 不改判不翻旗不销账：段1 排除永不入队（排除清单逐封点名、队列交集为空才 matched，交集非空判 violated 不垫场）→ 段2 回执入队候选（队空 missing_all，队非空只 partial，候选不清项）→ 段3 验收闸（拒收逐项点名只 partial：闸行为对平但回执缺；草案就绪/已销账 matched）→ 段4 销账草案（草案实存只 partial，draft_only 不生效；无草案 missing_all）→ 段5 销账生效（销账信实存+pending 清空+effective 才 matched）。合成演示走通永不垫真况：demo_pass=true 而真队列空时段2 照样 missing_all（demo_pass_not_counted_as_real 单列）。unexpected 单列心跳/敲门/实质静默/report_due，只证存活与龄期，不清任何 diff 行；与 v49 阶段定位 cross_check 一致性单列。execute 恒保留指挥官流水。

## 真跑（2026-12-21 01:34:12+08:00，只读真账本）
verdict=real_ledger_contrast_pass_real_flaw_open，current_stage=waiting_receipt，合成演示五段全 ok 但不垫真况；当日 mesh 16 件（CMD 11 / LIUDI 5，心跳不算回执，末封 CMD202612210011 01:32:52 待回），receipt_queue=[] 队深 0，排除 16 封永不入队（指挥官令 10/心跳 3/令前待装 2/敲门 1，队列交集空）；对照五段：段1 matched、段2 missing_all、段3 partial（acceptance_refused_incomplete，三卡逐项点名 missing_receipt_letter W4/W5/W6）、段4 missing_all（closure_letter_draft=null）、段5 missing_all（closure_letter_id=null、pending 五项全未清、effective=false），diff matched1/partial1/missing_all3/violated0，contrast_flaw_open=true，cross_check_v49 阶段一致；unexpected 心跳 3 封（末次 LIUDI202612210005 只证存活）、敲门 CMD008/009 点名、末次实质 LIUDI003 静默 64.9 分钟；装席令 CMD007（00:31:17）已等 62.9 分钟龄期档 **report_due**（只标面标签）；base diff matched 0 / partial 0 / missing_all 5，install_gate=blocked_pending_receipts，四生效旗全 false；整包 manifest 63 件 / 394,992B（demo 实跑快照口径）。回执未到不冒充已装席，也不等于未开工。

## 边界
真账本只读，不发信不 push、不部署、零 D1、零新凭证；本地样机派生面不等于母舰驾驶舱生产接线。装席回执三数实数、流水首封、CMD006 专属回执、头像恢复亲眼实证未到前，不冒充两席同装生效/已恢复白天打法。判定 2026-12-25，脑登记待 embedding，通话 OFF_RESERVED，聊天 polling_2min，realtime_claim=false。本线已空，可立刻补位。
