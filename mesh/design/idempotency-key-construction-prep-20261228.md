# 幂等键施工准备（S5夜线·2026-12-28）

判定：**待补/可施工准备**——键形与本地核已在，生产硬闸未上。承 CF 主触发设计（`cf-master-trigger-design-prep-20261228.md` 步3「无此键不切主」）：本件把幂等键从一句话钉成可施工契约，未施工、未部署、未首抓。

## 现状亲核（本轮）
- 派单核已产键：`src/lib/aladdin-dispatch-core.ts`（4,148B）每源产 `idempotencyKey = ${roundId}:${sourceId}`，同源重复派单 skip `duplicate_source`，round_id 脏/缺整轮拒派（fail-closed）。
- 批次账核已判重：`src/lib/data-source-batch-ledger-core.ts`（8,370B）以 `(round_id, source)` 为幂等键，同轮同源重复到达记 `duplicate` 偏差、只计一次；非本轮源记 `unexpected` 具名。
- 缺口三处：① 生产 ingest 端无唯一约束亲核证据（`collection-sync-mechanism-20261228.md`：ingest 只有 `?source=X` 不带 round_id，生产幂等未亲核）；② gw cron-router body_json 静态、无 round_id 模板（`bus-cron-router-check-20261228.md` 缺口4），点火不带批次号；③ 内容哈希判重只在本地单源样机（entries 哈希不变 skip），未上生产。
- 三路现状：CF 主（设计中）、GitHub 备（`13 * * * *` 统一 cron，7 tick 缺席）、手动补跑——三路若同轮叠加，现无生产硬闸防双写，只有 concurrency 半闸。

## 键契约（施工照此，不临场改口径）
1. **键形**：`(round_id, source_id)` 二元组为正本，字符串形 `round_id:source_id` 只作传输/日志面。round_id 按**计划节拍时刻**生成（UTC 窗 id，迟到标 late 不改键），三路同轮必须算出同一 round_id——手动补跑带原轮 round_id，不生成新键冒充新轮。
2. **分隔防撞**：source_id 入键前过白名单字符集（小写字母/数字/连字符/下划线），含 `:` 或空白的源 id 具名拒绝入派单，不靠转义凑合；round_id 同理限长（派单核现 64）与字符集。
3. **认领状态机**：ingest 侧每键一行认领记录，状态 `claimed → stored | failed`。先认领后写入：同键第二路到达见 `stored` 直接 skip 回原结果摘要；见 `claimed` 未过期回 `in_progress` 不双写；见 `failed` 或 claimed 超时（租约，建议 15 分钟，施工定版）允许同键重试接管，接管记 attempt 计数。
4. **内容哈希二闸**：同键同内容哈希 skip 不写 D1（省写额度）；同键**异**内容哈希不静默覆盖——具名 `content_conflict` 落偏差账，等对账裁（同轮同源两份不同数据是信号不是噪声，八维口径）。
5. **唯一约束落点**：D1 认领表 `PRIMARY KEY (round_id, source_id)` 硬约束兜底，应用层判重只是快路径；约束冲突即判重命中，不报错重试风暴。表结构施工前与源账/批次账落 D1 件对齐，不另起孤表。
6. **回执语义**：ingest 回执分三态具名 `stored / skipped_duplicate / in_progress`，批次账按回执记实到/重复，不按 HTTP 200 猜。skipped 不算 FAIL，in_progress 超时未决记偏差。

## 施工顺序（每步可回滚）
1. round_id 注入：cron-router body 模板占位符（计划节拍生成）+ GitHub workflow 同口径产 round_id，两路对同一节拍算出同键先影子对账（只落账不入仓，差异=0）。
2. ingest 认领表 + 唯一约束 + 三态回执，影子模式只记 would_skip 不真 skip，跑一轮对账误判=0 再切真 skip。
3. 内容哈希二闸 + conflict 偏差账接批次账核（duplicate/unexpected 已有，新增 content_conflict 类）。
4. 三路叠加实测：同 round_id CF+GitHub+手动三路点火，入仓行数不翻倍、回执三态对版，才许 CF 切主（承主触发设计验收数）。

## 验收数（施工后逐项回读，不垫数）
- 同键双路/三路点火：stored 恰 1 行，其余 skipped_duplicate，D1 行数不翻倍。
- 同键异哈希：content_conflict 具名 1 条，原行不被覆盖。
- claimed 超时接管：attempt 计数 +1，最终 stored 恰 1 行。
- 脏键（round_id 缺失/source_id 含冒号）：具名拒绝，零写入。
- 影子对账：两路 round_id 逐轮一致，差异=0 才切真 skip/切主。

## 卡点具名（谁动）
- 指挥官裁：租约时长、content_conflict 处置口径（保留首份/后到覆盖/人工裁）、认领表与源账落 D1 同批还是先行。
- 部署保留域：gw/ingest 部署等掌舵人放行，批准卡合并一张；首抓/注册/付费源另闸，不随幂等施工放行。
- 未亲核项：生产 ingest 现行参数面（未知参数忽略还是拒绝）、D1 现有表结构——施工第一步只读核，找不到报主席不猜。

硬闸不变：sellable=0、charging=false、price=null、purchasable=false、supply_ready=false、三锁 0/19、真数 0/118 未翻。未施工、未部署、未手动 dispatch。不自销账，待主席验收。
