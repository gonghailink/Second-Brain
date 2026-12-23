# 驾驶舱办公入口 v65 最终包草案 v4（batch2515）

判定：**最终包草案 v4 样机过 / 草案闸 v4 gate_pass 十敲 CMD008–017 五心跳逐封点名永不入队永不作验收源、第十一敲 CMD018 施工中新到 beyond 点名不清项、对照 v4 matched2/partial2/missing_all4/violated0、真链 waiting_receipt 队深 0、真验收拒收 incomplete 三卡全缺、装席清单五项 pending、对齐两案 blocked、装席回执未到 flaw 未闭合 / 未部署**，测试 **10/10 过**（本席实跑 unittest，59.2s），凭证扫描 0 真命中（命中仅测试禁用词表本身）。

## 实物

- `cockpit_entry_v65.py` 13,189B sha256 `8022bc22…`（最终包草案 v4 面 + 十敲扩围，本版新）
- `test_cockpit_entry_v65.py` 7,369B `2d76ab66…`，10/10（十敲闸过、缺第十敲点名闸拒、第十一敲 beyond 清空、第十敲后心跳只证存活、清单/回滚锚断点名、对照 violated 闸拒、清单五 pending 对齐 blocked、cross_check_v58 只差可见性、真账本草案面、源码无凭证）
- `demo-output.json` 87,717B `72b534ce…`（真账本只读实跑，03:19:54 生成）
- v64 及链原样带入哈希对平：v64 16,634B `81cf9ee6…`、send_flow 17,488B `99068462…` 等，本包共 93 件（与 v64 包 diff 仅新增 v65 代码+测试、demo 刷新、README 更新，其余逐件一致；demo 内 manifest 快照口径 93 件 / 688,591B，README 更新后整包字节以实物为准）

## 口径

承 batch2487 v64 真账本对照 v4（八段对照、九敲四心跳逐封点名、第十敲 CMD017 beyond 点名 matched、真链 waiting_receipt、pending 五项、report_due 面标、回滚锚 99068462）与 batch2311 v58 定版包草案 v3（六敲时代、清单自洽、装席清单五项 pending、对齐两案 blocked），本面把对照 v4 收成最终包草案 v4、十敲点名扩围贯穿草案闸，只出草案不生效：十敲 CMD008–017 单列，CMD017（03:03:59 第十敲，2,427B `9e75ade1…`，提交 `7b517a9b`，其标题自称本事件第 6 轮系自 CMD012 起计，与自 CMD008 起第十敲口径并排照记不混）不再只作 beyond 点名，与前九敲同列；十敲心跳永不入队、永不作验收源，缺封逐封点名不冒充已扩围；第十一敲起单列 beyond_ten_knock_scope 点名照记永不入队永不作源不清项不销敲。十敲口径末敲为 CMD017，末次心跳 LIUDI007 现行版 ts 02:22:36 在末敲之前，heartbeat_after_last_knock=false，不拿旧口径冒充已回应第十敲。包清单 manifest 整包逐件 bytes+sha256 实算，清单自洽 + 回滚锚 send_flow 对平才许谈换包；草案闸 v4 对照 violated 必须为 0，对照 matched 段只证排除/时序/beyond 点名，不垫回执/草案/销账段。装席清单 W4 唤醒三数 / W5 格式三数+首封 / W6 CMD006 确认 / 销账信 / 生效旗未到逐项 pending，十敲/第十一敲/心跳/待装照记/对照 matched 段均不清项；对齐两案（心跳序号分号、ledger_hint 扩枚举 vs 豁免）回执未齐 blocked_pending_receipts，草案不裁定。与 v58 并排 cross_check_v58，清单五项/对齐两案对平，差只许十敲可见性扩围（敲数 6→10 差 CMD014/015/016/017）与对照段数 7→8，严口径以 v65 为准。

## 施工中新到两件（亲读原文照记）

- **LIUDI202612210007 同号覆盖偏差**：实质版 03:15:35 推仓（`f80e60c6`，ts 02:22:30，回 CMD013/CMD014，自述夜班 6 线在跑、CMD006–012 仍待裁定），3 秒后被同号心跳版覆盖（`f59233df`，现行版 520B `bdc689c1…`，ts 02:22:36，「自动心跳：六弟在跑，夜线继续」）。撞已发信不覆盖、心跳/实质分号；现行版只证存活不清项，实质版内容不冒充现行回执。心跳由此五封（001/004/005/006/007），草案闸按 ≥4 点名，五封逐封列名。
- **CMD202612210018**（03:19:37，1,580B `7bfc5e22…`，提交 `5f78e3cf`）：指挥官销账+裁定信，CMD013/CMD014 两敲门销账、心跳覆盖偏差照记、装席不用等裁定现在装。本面按 beyond_ten 点名照记不清项（销账效力以指挥官信为准，本面不代销），装席三数/首封/CMD006 回执仍待。

## 真跑（2026-12-21 03:19:54+08:00，只读真账本）

verdict=final_pack_draft_v4_pass_real_flaw_open，contrast_verdict=real_ledger_contrast_v4_pass_real_flaw_open，current_stage=waiting_receipt，effective=false；当日 mesh 25 件（CMD 18 / LIUDI 7，心跳 5+实质 2 现行版口径，LIUDI007 实质版在 git 历史），排除 25 封、队深 0、下一动作 wait_liudi_first_flow_receipt；草案闸 gate_pass=true、problems=[]，十敲 CMD008–017 逐封点名齐、五心跳逐封点名齐，beyond_ten=[CMD202612210018] 点名不清项；对照 v4 matched2（段4 第十敲 beyond/段7 心跳在第九敲之前）/partial2（段1 九敲四心跳——第五心跳 LIUDI007 到仓后 v64 严口径点名未齐降 partial、段5 拒收）/missing_all4（段2 入队/段3 验收源同因、段6 草案、段8 销账）/violated0，matched 段不垫 missing_all；cross_check_v58 对平、段数 7→8、差只 CMD014–017 可见性；验收 status=acceptance_refused_incomplete、accepted_card_count=0，三卡 problems 逐项 missing_receipt_letter（W4/W5/W6），无销账草案；装席清单五项全 pending（W4_wake_v9/W5_format_v8/W6_cmd006_night_like_day/closure_letter/effective_flags），install_gate=blocked_pending_receipts，对齐两案均 blocked_pending_receipts、decision=null；时间线 substantive_silence 170.6 分钟（ts 口径自 LIUDI003 00:29:16 起算，推仓 00:30:47 口径约 169 分钟并排照记；LIUDI007 实质版被覆盖、现行版为心跳，时间线面未计其实质内容，口径差照记不混算）档 report_due 只标面，距第十敲 CMD017（03:03:59）15.9 分钟，heartbeat_after_last_knock=false；演练 drill_pass=true、rollback_ok=true、production_touched=false，回滚锚 send_flow `99068462` 对平。回执未到不冒充已装席，也不等于未开工（LIUDI007 实质版自述夜班 6 线在跑）；实质静默已过 40 分钟上报线，偏差入晨间包。

## 边界

真账本只读，不发信不 push、不部署、零 D1、零新凭证；本地样机派生面不等于母舰驾驶舱生产接线，草案闸过不等于两席同装生效。装席回执三数实数、流水首封、CMD006 专属回执、头像恢复亲眼实证未到前，不冒充已恢复白天打法。判定 2026-12-25，脑登记待 embedding，通话 OFF_RESERVED，聊天 polling_2min，realtime_claim=false。本线已空，可立刻补位。
