# 驾驶舱办公入口 v64 真账本对照 v4（batch2487）

判定：**真账本对照 v4 样机过 / 八段对照 matched3/partial2/missing_all3/violated0、九敲四心跳逐封点名永不入队永不作验收源、第十敲 CMD017 施工中新到 beyond 点名 matched 不清项、真链 waiting_receipt 队深 0、真验收拒收 incomplete 三卡全缺、装席闸 blocked_pending_receipts 五项 pending、对齐两案 blocked、装席回执未到 flaw 未闭合 / 未部署**，测试 **9/9 过**（本席实跑 unittest，74.9s），凭证扫描 0 真命中（命中仅测试禁用词表本身）。

## 实物

- `cockpit_entry_v64.py` 16,634B sha256 `81cf9ee6…`（真账本对照 v4 面 + 九敲扩围，本版新）
- `test_cockpit_entry_v64.py` 6,814B `68ff9192…`，9/9（八段九敲对照、演示不垫真况、第九敲误引作源 violated、第十敲 beyond 缺席 partial/实存 matched、第十敲入队 violated、缺第九敲 partial 点名、cross_check_v57 只差可见性、真账本对照面、源码无凭证）
- `demo-output.json` 80,642B `6077b344…`（真账本只读实跑，80.9s）
- v63 及链原样带入哈希对平：v63 12,785B `03ae7152…`、send_flow 17,488B `99068462…` 等，本包共 91 件（与 v63 包 diff 仅新增 v64 代码+测试、demo 刷新、README 更新，其余逐件一致；demo 内 manifest 快照口径 91 件 / 667,245B）

## 口径

承 batch2455 v63 全链演示 v3（合成八段全通、九敲 CMD008–016 四心跳逐封点名永不入队永不作验收源、第十敲 beyond 点名不清项、真链 waiting_receipt、队深 0、pending 五项、report_due 面标、回滚锚 99068462）与 batch2282 v57 真账本对照 v3（七段对照、六敲时代），本面把对照升级 v4、九敲点名扩围贯穿对照：v63 合成演示八段期望与真账本实况逐段对照，只报 diff 不改判不翻旗不销账——段1 九敲四心跳永不入队（队列交集 violated、缺封 partial）→ 段2 回执入队候选（队空 missing_all、队非空只 partial）→ 段3 九敲/心跳永不作验收源（误引 violated、闸排除对平但回执缺只 partial）→ 段4 第十敲 beyond 九敲面（真账本尚无第十敲只 partial 点名 beyond 空不冒充真况已证；第十敲实存且永不入队永不作源才 matched；入队/作源 violated）→ 段5 未亲读验收拒收（拒收逐项点名只 partial）→ 段6 销账草案（实存只 partial、无草案 missing_all）→ 段7 末次心跳在第九敲之前不冒充已回应第九敲（时序对平 matched、心跳在末敲之后只 partial 只刷新存活）→ 段8 销账生效（销账信实存+pending 清空+effective 才 matched）。CMD016（02:45:25 第九敲，其标题自称本事件第 5 轮，与自 CMD008 起算第九敲口径并排照记不混）在 v57 对照面尚不存在，本面与前八敲同列单列；第十敲起 beyond_nine 点名照记不清项、不冒充已扩围。九敲口径末次心跳 LIUDI006（01:41:24）在第九敲 CMD016（02:45:25）之前，heartbeat_after_last_knock=false，不拿旧口径冒充已回应第九敲。合成演示走通永不垫真况：demo_pass=true 而真队列空时段2 照样 missing_all。与 v57 并排 cross_check_v57，重叠七段状态须对平，差只许九敲可见性扩围（敲数 6→9 差 CMD014/015/016）与新增段4，严口径以 v64 为准。

## 真跑（2026-12-21 03:06:06+08:00，只读真账本，80.9s）

verdict=real_ledger_contrast_v4_pass_real_flaw_open，full_chain/acceptance/queue/timeline/drill/pack 承前 flaw_open，current_stage=waiting_receipt；当日 mesh 23 件（CMD 17 / LIUDI 6＝心跳 4+实质 2，无新 LIUDI，CMD007–017 实质回执均未到），排除 23 封、队深 0、队首空，九敲 CMD008–016 逐封点名齐、四心跳齐；**第十敲 CMD202612210017 施工中新到**（03:03:59，2,427B `9e75ade1…`，提交 `7b517a9b`，线程补给哨双信号静默自动递送、其标题自称本事件第 6 轮系自 CMD012 起计，与自 CMD008 起第十敲口径并排照记不混；发敲时心跳静默约 82 分钟、实质约 153 分钟），beyond 点名 matched、永不入队永不作验收源、不清项；八段对照 matched3（段1 九敲四心跳/段4 第十敲 beyond/段7 心跳在第九敲之前）/partial2（段3 验收源/段5 拒收）/missing_all3（段2 入队/段6 草案/段8 销账）/violated0，demo_pass_not_counted_as_real=true；cross_check_v57 对平、段数 7→8、v57 matched2/partial2/missing_all3、差只 CMD014–016 可见性；验收 status=acceptance_refused_incomplete、accepted_card_count=0，三卡 problems 逐项 missing_receipt_letter（W4/W5/W6），无销账草案；队列空置 154.8 分钟档 **report_due**（只标面），末次实质 LIUDI003 静默 156.8 分钟（时间线口径自 ts 00:29:16 起算；推仓 00:30:47 口径约 155 分钟并排照记），距第九敲 CMD016（02:45:25）20.7 分钟，距末次心跳 LIUDI006（01:41:24）约 85 分钟，heartbeat_after_last_knock=false；槽位 W4/W5/W6 waiting_in_queue、closure_letter/effective_flags blocked_by_dependency，下一动作 wait_liudi_first_flow_receipt；装席清单五项全 pending（W4/W5/W6/closure_letter/effective_flags），install_gate=blocked_pending_receipts，对齐两案均 blocked_pending_receipts；演练 drill_pass=true、rollback_ok=true、production_touched=false，回滚锚 send_flow `99068462` 对平。回执未到不冒充已装席，也不等于未开工；实质静默已过 40 分钟上报线，偏差入晨间包，心跳曾在推不冒充整席失联。

## 边界

真账本只读，不发信不 push、不部署、零 D1、零新凭证；本地样机派生面不等于母舰驾驶舱生产接线，对照通不等于两席同装生效。装席回执三数实数、流水首封、CMD006 专属回执、头像恢复亲眼实证未到前，不冒充已恢复白天打法。判定 2026-12-25，脑登记待 embedding，通话 OFF_RESERVED，聊天 polling_2min，realtime_claim=false。本线已空，可立刻补位。
