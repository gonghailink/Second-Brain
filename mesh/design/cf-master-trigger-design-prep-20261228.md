# CF 主触发设计准备（S5夜线·2026-12-28）

判定：**待补/可施工准备**——设计钉死，未施工、未部署、未切换。触发条件已达：aladdin 统一 cron 17:13–23:13 CST 累计 **7 tick 全缺席**、runs=0、state=active（`aladdin-tick-2313-observation-20261228.md`），CMD036 授权备 CF 主触发设计。施工/切换等指挥官裁，部署属保留域另等放行。

## 一句话设计
一主一备一哨：**CF Cron Trigger 挂 gw Worker 当唯一总闹钟**（主），GitHub 统一 cron `13 * * * *` 降为低频对账后备（备），本地哨只盯新鲜度敲人（哨）。不新开第五系统，闹钟住总线。

## 现状亲核（本轮）
- gw cron-router 在仓：`packages/proxy/src/runtime/cron-router.ts`，每分钟 tick 查 D1 `cron_jobs WHERE enabled=1`、`last_fired_minute` 抢占防重复点火、扇出上限 `MAX_DISPATCHES_PER_TICK=20`、结果落 `cron_run_logs`。
- `wrangler.jsonc` 无 `triggers.crons` 段（grep cron 0 命中）——生产触发器是否 dashboard 侧配置、tick 是否真跑，未亲核，不称已上线。配置须入仓防部署冲掉（SITES_HOST 教训）。
- GitHub 备面现役：`.github/workflows/aladdin-collect.yml` 唯一 schedule `13 * * * *`，内部分 adsb/daily 两轮、concurrency 单点火闸、`.collect-state` 窗标记防重复。文件头已写明一主一备一哨口径。
- 额度：CF 免费档 5 trigger/账号、Workers 100k 次/天；主闹钟占 1 trigger。省额度版精确表达式约 26 次/天（0.03%），每分钟 tick 版 1,440 次/天（1.44%），均不烧额度（`cf-free-quota-quantify-20261228.md`）。

## 施工设计（照此施工，不临场改口径）
1. **触发器入仓**：`wrangler.jsonc` 补 `triggers.crons`。两选一施工前定版：A 精确表达式（`13 * * * *` 对齐现役节拍，省额度，推荐先行）；B 每分钟 `* * * * *` 复用 cron-router 通用任务表（灵活但多 1,440 次/天+D1 读 28,800 行/天）。改触发器传播最长约 15 分钟，传播期漏跑不计故障，等一刻钟再验收。
2. **点火口**：CF tick 只派发不采集——生成 `round_id`（UTC 窗 id，与现役 daily 窗口径一致）→ HTTP 扇出调采集入口（阿拉丁批量口/ingest），一轮一请求打包，不逐源 curl。扇出 >20 源分 tick 或批量口，不超 `MAX_DISPATCHES_PER_TICK`。
3. **幂等键** `(round_id, source)`：CF 主、GitHub 备、手动补跑三路同键，重复点火不重复入仓；内容哈希未变不写 D1。无此键不切主。
4. **落账**：每 tick 写 `cron_run_logs`（job/ran_at/ok/duration/error）；偏差账应到轮 vs 实到轮自动对账，缺轮具名 late/manual，不冒充准时。Cron Events 只留 100 次，自账为准。
5. **影子对账先行**：CF 主触发先影子跑一轮（只落账不入仓或入影子表），与 GitHub 备面对账差异=0 才切主；切主后 GitHub schedule 降每日一跑对账，不删 workflow（后备+手动 dispatch 口保留）。
6. **哨兵**：本地只查 `cron_run_logs` 新鲜度，超时（如 >2 个节拍无 ok 行）敲主席/指挥官，不直接点火，防双主打架。
7. **回滚**：切主异常一键回 GitHub schedule 为主（workflow 未删、节拍未改），CF trigger 置空/禁用，`round_id` 幂等保证回滚期不双采。

## 验收数（施工后逐项回读，不垫数）
- CF tick 真跑：`cron_run_logs` 连续 ≥3 个节拍 ok=1，迟到量分钟级具名。
- 自动首通证据：aladdin-data 出现 CF 点火轮次新 commit/ingest 记录，`round_id` 对版；手动 dispatch 不计。
- 幂等实测：同 `round_id` 双路点火，入仓行数不翻倍。
- 额度实测：一轮 tick CPU/子请求数亲测（免费档 10ms CPU、50 子请求/次），日增调用对版估算。
- 备面降级后 GitHub 对账跑通一轮，偏差账缺轮具名。

## 卡点具名（谁动）
- 指挥官裁：A/B 表达式选型、影子对账窗口、切主时点；首抓/注册/付费源另闸，不随触发切换放行。
- 部署保留域：gw 部署+trigger 配置等掌舵人放行（今晚 gw 已部署 208 件，trigger 增配是新部署面，另算批准卡、合并一张）。
- 未亲核项：生产 dashboard trigger 现况、cron-router 生产 tick 实跑、采集批量入口现况——施工第一步只读核，找不到报主席不猜。

硬闸不变：sellable=0、charging=false、price=null、purchasable=false、supply_ready=false、三锁 0/19、真数 0/118 未翻。未施工、未部署、未手动 dispatch。不自销账，待主席验收。
