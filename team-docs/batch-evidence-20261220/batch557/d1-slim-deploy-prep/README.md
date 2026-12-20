# D1 写瘦身部署备（2026-12-20 19:13 CST，未部署）

判定：**备齐过 / 部署待指挥官**。承六弟 LIUDI202612200076 异常转报（掌舵人 19:07「六弟说我们的数据库写数多了」）+ batch411/423。

## 实数对账（一手）

- 六弟日结（18:45 取数，CF GraphQL）：总写 **13,544** 越升级线 10,000；gonghai-gw 写 13,401（98.9%），昨日 gw 写 5,269 的 2.54 倍；总读 1,918,232（上限 38.4%，未爆）。
- 本席 19:1x 复核（d1_usage_check）：总写 13,858/100,000、总读 1,999,563/5,000,000，gw 写 13,714——与六弟同口径续涨，**离 70k 预警/90k 熔断还远，是趋势异常不是生存告警**，但连续第十五天放大须治。
- 主因对平：`api_key_request_logs` INSERT 写 **7,909 行/719 次 = 11.0 行/次**。生产 sqlite_master 一手核：该表 9 命名索引 + 1 autoindex = 10 索引写 + 表行 1 = **11，精确对平**。仓 migrations 里另有 key_charged/user_charged/surface/pool/target/ingress 六索引生产不存在（反向漂移，勿盲跑迁移补齐，那会再加 6 写/次）。
- 次因：cron 路由约 4,155（cron_run_logs INSERT 2,876、cron_jobs UPDATE 678+601）、api_keys last_used_at UPDATE 843、mesh 约 294（六弟拆分，语句级低库级 1.7%，参考口径）。

## 瘦身三刀（本包备齐，均未执行）

1. **删重复索引** `idx_cron_run_logs_job (job_id,ran_at DESC)`，留 `idx_cron_run_logs_job_ran (job_id,ran_at)`：SQLite 索引可逆扫，ORDER BY ran_at DESC LIMIT 与 DELETE job_id 一支够。日省约 1,548 写（近24h 入行数，batch411）≈总写 11.4%。
2. **删 plain created 索引** `idx_api_key_request_logs_created`：D1 查询面全走表达式 `strftime(...created_at)` 由 `idx_request_logs_utc_created_at` 服务，代码实查无 plain created_at 范围/排序查（request-logs.impl.ts + admin-analytics.impl.ts）。日省 719 写 ≈5.3%。其余 8 索引（user/key/key_status/model/provider/status/user_email/utc 表达式）都有真查询面，**不盲砍**。
3. **代码节流补丁** `write-throttle.patch`（1,345B，git apply --check 过，仓已还原干净）：
   - cron-router last_status 只在变化时写（`AND last_status != ?1`）：brain-announce 每分钟 ok 同值，省约 1,440 写/日量级（上限估，实际以日结回读为准）。
   - api_keys last_used_at 60 秒节流（承 oauth touchLastUsed 60_000 先例）：843 写中同钥匙分钟内重复部分省下，粒度损失 ≤60 秒。
   三刀合计日省上限约 3,700 写（≈总写 27%），把日写压回约 9,800 级、升级线下。采样/批量/TTL/移出 D1 不动——请求日志是结算审计面，先瘦索引与无谓 UPDATE，不伤账。

## 部署序（指挥官执行，本包未执行）

1. 跑 `slim-indexes.sql` 两条 DROP（逐条，跑前 sqlite_master 快照留档）→ 回读索引清单应少 2。
2. apply `write-throttle.patch` + batch423 `store-threads-window.patch`（本席复验 git apply --check 仍过）→ 跑 mesh 两测试文件（应 27/27）→ 部署 proxy（gw 总线凭证纪律照旧）。
3. 0047 三件入仓登记消漂移（batch423 包内，d1 件 IF NOT EXISTS 安全）。
4. 验收回读：次日日结写数对照（目标 <10,000 升级线）、thread_status 正常、请求日志/分析面查询无回归、cron last_status 仍更新。异常用 `rollback-indexes.sql` 重建两索引（成对备齐）。

待补：integrations/mcp_server_items SELECT 502,947 读（六弟报）另案查缓存；last_seen 家族 640,396 读同理；仓外 cron_run_logs 聚合查调用方 query insights 定位（batch411 待补）；日志保留期删行保留域。未部署未写库未删行。
