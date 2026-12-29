# embedding 恢复判定硬化 stage（2026-12-29，S5 真活，本地攒批交指挥官统一推）

判定：**待补——恢复判定核缺口补齐亲测 14/14，供给仍 0/4、embedding 仍 DEGRADED，未下载、未换模型、未改配置、未写大脑。** 不自销账，未推仓未部署。

承 s1 供给描述符 stage（核 9,318B `6af61cd6`、测试 4,122B，8/8）与 23:14 探活件（recall exit1 HTTP400、命中 0、list_recent exit0，nemotron-3.5-embed-8b 自 2026-12-20 09:00 CST DEGRADED）。亲读旧核查出可穿缺口：未知字段（sellable/applied）静默吞、继承字段可冒充供给、同一探活证据复制两份可充连续通过、探活早于裁定照计数、通过探带 error_code 矛盾不具名、operator/collector/checker 占位（tbd）放行、upstream_status 写 still_degraded 照过、degraded_since 晚于快照不查、checker 别名（" Liudi "）绕异席、负时间戳放行。

stage 两件（`push-stage-s5-embedding-recovery/src/lib/`，目标主仓 `src/lib/`，同批推勿单推测试，推前远端重对齐；**硬化超集取代 s1 同名核只推本版勿双推**）：
- 核 12,268B `b19bb050…`：四面判定口径不变（裁定连续通过数+新鲜窗指挥官供给不编默认、探活 recall exit0 且 hits>0+对照面 exit0+charged 0、快照只认远端/生产+模型 id 逐字、回读计划指挥官+12:00–20:00+checker≠builder+恰四项），补：未知字段整拒、只读自有数据属性、探活证据去重、探活不早于裁定、pass+error_code 矛盾具名、席名/状态占位拒、上游坏状态（degraded/down/fail/error/unavailable/outage）具名阻断、degraded_since 不晚于快照、checker/builder 归一比对、时间戳须正。全齐只到 `ready_to_present_recovery`，recovered/model_switched/config_changed/brain_written 恒 false、applied 恒 0。
- 测试 6,245B `cac4f149…`：原 8 例保留 + 硬化 6 例，临时落 sb434 vitest **14/14 绿**，临时副本已删；未跑全量 tsc 不冒充全绿，合成供给不冒充真恢复。

卡点：指挥官修 gw 上游嵌入通道（本席不碰凭证）→ 定版连续通过数+新鲜窗 → 只读探活逐探供给喂核 4/4 → 推 stage → 白天 12:00–20:00 指挥官回读四项+异席抽验才清 DEGRADED；语义 0.7188<0.80、书办 268 等恢复后另闸。硬闸不变：sellable=0、charging=false、price=null、purchasable=false、三锁 0/19、真数 0/118、facade_ready=false。
