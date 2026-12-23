# batch590 D1 写瘦身落地（2026-12-20 19:3x CST）

判定：**索引两刀已落地回读过 / 代码节流刀待指挥官部署**。承 batch554/557 备稿。

## 已执行（生产 gonghai-gw D1，逐条）
1. 删前快照 `index-snapshot-pre.json`：两表共 12 索引，两目标都在，
   cron 重复对（job DESC / job_ran）齐。
2. `DROP INDEX idx_cron_run_logs_job`：success，changed_db=true，
   库体积 82,087,936 → 79,745,024B。日省约 1,548 写（batch411 近24h 入行）。
3. `DROP INDEX idx_api_key_request_logs_created`：success，
   体积 → 79,446,016B。日省约 719 写（日志插入次数口径）。
   请求日志每插入写数 11 → 10。
4. 回读 `index-snapshot-post.json`：10 索引，两目标已不在，其余 8+autoindex 不动。
5. 查询面验收：cron job_id+ran_at DESC 查询计划走保留索引
   `idx_cron_run_logs_job_ran` SEARCH；utc 表达式索引查今日日志 763 行正常。

合计日省上限约 2,267 写（估算，以次日日结实数验收，不冒充治愈）。
回滚：`rollback-indexes.sql`（batch557 成对件）原样重建两索引。

## 未执行（待指挥官）
- 代码节流补丁 batch557 `write-throttle.patch`（last_status 变化才写 +
  last_used 60s 节流，日省上限约 1,440+）：须 apply + mesh 测试 + 部署 proxy，
  生产部署归指挥官，本线未碰 gw 仓工作树（batch581 并行改 admin 中，避撞）。
- batch423 store-threads-window 补丁同批部署。
- 次日日结对照目标 <10,000 升级线；读面 integrations/last_seen 另案。
