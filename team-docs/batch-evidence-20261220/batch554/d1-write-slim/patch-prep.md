# 补丁备稿（未部署，生产变更待指挥官裁后施工+回读）

## A last_used_at 节流（零语义风险，oauth_access_tokens 已有同款先例 repository.ts:489）
critical-writes.impl.ts:194 与 admin-access.impl.ts:106：
  UPDATE api_keys SET last_used_at = datetime('now') WHERE id = ?
→ UPDATE api_keys SET last_used_at = datetime('now') WHERE id = ?
    AND (last_used_at IS NULL OR last_used_at < datetime('now','-5 minutes'))
WHERE 不命中时 rows_written=0。后台显示粒度变 5 分钟。
预估省 ~700 写/日（估算，843 基数，活跃钥匙数未知）。

## B cron_run_logs 重复索引删一（batch411 已实锤双索引）
生产存在 idx_cron_run_logs_job(job_id,ran_at DESC) 与迁移内
idx_cron_run_logs_job_ran(job_id,ran_at) 功能重复。
迁移草案见 0047_drop_dup_cron_index.sql.draft。删前先查生产
sqlite_master 确认两索引都在、查询计划走保留者。
预估省 ~959 写/日（2,876/3 推算插入数）。

## C cron last_status 条件更新（cron-router.ts:216）
  UPDATE cron_jobs SET last_status=?1 WHERE id=?2
→ ... WHERE id=?2 AND (last_status IS NULL OR last_status != ?1)
稳态 ok 时零写。预估省至多 601 写/日。

## D api_key_request_logs 索引瘦身（15 个，不盲砍，逐个裁）
保留（有查询参数实证）：created、user_created、key_created、model_created、
user_email_created、status_created、provider_created、utc_expr。
候选删（admin 查询面无对应筛选参数，grep 实证 ingress/surface/pool/target
在 request-logs 路由零命中）：ingress_created、surface_created、pool_created、
target_created、key_charged_created、user_charged_created、key_status。
删前逐个查生产查询计划+近 7 日语句读量，读放大可接受才删。
每索引实测均摊 ~479 写/日，删 5 个预估省 ~2,397 写/日。
注意：charged_cost 两索引可能服务计费对账聚合，须先查 shared.ts 聚合面。

## E 高频 cron 成功日志降采样（语义变更，保留域裁）
brain-announce 类每分钟成功日志占 cron_run_logs 92%（batch411）。
方案：失败必记、成功每小时汇总一条。预估再省至多 ~2,800 写/日。
影响日结对账口径，须六弟同步改判据后再动。
