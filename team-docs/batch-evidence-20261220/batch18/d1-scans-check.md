# D1 两扫部署稿复核（五线十八批第3线，2026-12-20）

复核对象：`d1-two-scans-patch-2026-12-20/`（README 1,292B、patch 498B、0047 SQL 249B、measure_rows_read.py 1,805B、基线 383B）＋定位稿 `proactivity/2026-12-19-d1-two-scans/两处全表扫定位与治法.md`。对照 gw-build 现行树一手实查。**判定：待补——方向过，部署稿原样不可直接部署，先修下列 5 处。未部署、未写库。**

## 处一 mesh_threads：治法成立，稿件三缺

实查对平：`store.ts:447` 仍是无窗口全表 GROUP BY（events 半已 7 天窗口＋`INDEXED BY idx_mesh_events_ts`，`since` 变量在作用域内，补丁可复用）；`stall-referee.ts:65` 每分钟 `mesh_threads WHERE updated_at >= ?1` 无索引可用；0043 只有 `idx_mesh_threads_state(state, member_id)`。基线 threads 仅 20 行、旧查 rows_read=20——**防增长件，非当前大头**，README 定性诚实。

1. **patch 文件不可 apply**：hunk 头只有裸 `@@`，缺 `@@ -a,b +c,d @@` 行号，`git apply --check` 报 `No valid patches in input`（exit 128）。部署时须按实代码手改 store.ts:447 或重生成真 patch，不许拿此文件当施工件。
2. **INDEXED BY 硬依赖部署序**：索引不存在时该查询直接报错（非降级全表扫）。README 序「先 migration 0047 → 再部署 proxy」正确，但须写死为闸：migration 回读 `idx_mesh_threads_updated` 存在后才许部署代码；回滚同理先退代码后（或永不）删索引。裁判 threads 半未加 INDEXED BY，靠优化器自选——受益是预期非保证，回读时单测 referee rows_read 验证。
3. **migration 只备了 D1 一份**：仓内 migrations 三方言并行（`migrations-d1/-mysql/-postgres`，现最高 0046，0047 编号无撞）。0047 须补 mysql/postgres 两份（postgres 版带 `SET search_path`，0046 先例），否则三方言漂移。注 `INDEXED BY` 是 SQLite 语法，events 半已有先例，mesh 面本就是 D1 路径，不新增风险面。
4. **测试替身不覆盖此查**：`mesh-threads.test.ts` FakeD1 对 `FROM mesh_threads` 一律按 open 线返回、忽略 GROUP BY/窗口，lastActivityByMember 无真语义测试。改后须补一条：7 天外 updated_at 不计入 last_seen、7 天内计入；并按 gw-build AGENTS 跑 `npm run typecheck:admin`。

## 处二 cron_run_logs：嫌疑未定性，测量稿两处口径错

实查对平：全仓读 cron_run_logs 只有 admin 按 job 查（`cron-jobs.ts:296`，已有 `idx_cron_run_logs_job_ran`）与删 job 时连带 DELETE；cron-router 只写不读。**代码里不存在 COUNT/GROUP BY 聚合查**——基线三条聚合各 rows_read=22,965 证明的是「若有人这样查会全表扫」，不证明生产真在扫。真烧点仍未定位，治法（窗口化/ran_at 索引/保留期）无的放矢前不施工，此点 README 已诚实标注。

5. **测量脚本两查口径错，基线数字须打折**：
   - `cron_ok24h`：`ran_at` 是 INTEGER epoch ms（0039），脚本却 `ran_at >= datetime('now','-1 day')` 拿整数比文本，语义恒假——rows_read=22,965 只说明扫了表，不说明 24h 失败查的真实代价。改 `ran_at >= <epoch ms>` 重测。
   - `cron_admin_by_job` rows_read=0：查的 `job_id='brain-announce-rt'` 疑非真实 id（定位稿称 announce-rt 每分钟一行占大头），0 行读更像查无此 job，**不能**当「索引有效」的证据。先查 cron_jobs 真实 id 再测。
   - 附带：表已从 21,301（12-19）涨到 22,965（12-20 基线），announce-rt 每分钟一行仍在膨胀；保留期删行属保留域，不自决。

## 修订后部署序（指挥官唯一操作人）

1. 修 measure 脚本两口径 → 重跑存新基线（真实 job_id、epoch ms 窗口）。
2. 补 0047 三方言 → apply D1 migration → 回读索引存在。
3. 手改 store.ts:447（窗口＋INDEXED BY＋bind(since)）＋补语义测试＋typecheck → 部署 proxy。
4. 回读：thread_status 单查 rows_read、referee 单轮 rows_read、gw 读速率（万/小时）与治前对照；登记正本＋维护日志。
5. 处二待真烧点定位（D1 query insights 按 SQL 排序看 cron_run_logs 相关查的频次×rows_read）后再裁治法；保留期先报掌舵人。

八维照痕：照出 patch 不可 apply、INDEXED BY 部署序硬闸、三方言缺两份、处二测量两口径错且聚合查不在代码内；缺生产 query-insights 真烧点与修正后基线；下一步按上序 1→2→3 施工，处二先定位不先治。
