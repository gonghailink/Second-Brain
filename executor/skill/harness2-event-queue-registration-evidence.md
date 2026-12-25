# harness2 事件队列登记真样本 · 证据（2026-12-25）
方法正本 ../METHOD.md；改进账 ../ledger.md。补 trigger-sentry 诚实边界「事件队列靠任务收尾登记」一格。
## 机制
register_event.py 登记门：类型白名单（big_task_completed/dual_ledger_checkpoint/trial_completed）；大任务/试跑须带实物路径且盘上存在；禁凭证字段（递归）；同 id 同内容幂等不重登、同 id 异内容拒绝；判定拒绝不改队列（sha 不变实证）；原子追加（tmp+fsync+rename）带 registered_at 与 event_sha256。
## 真跑 10/10 ALL PASS（run_evidence.py 可复跑，evidence.json）
登记成功 / 幂等 / id 冲突拒 / 无实物拒 / 假实物拒 / 凭证拒 / 未知类型拒 / 登记后触发哨真 WAKE / 哨去重静默 / 队列恰1封带哈希。独立读回 verify_readback.py 7/7。
## 诚实边界
只本地真样本，未接真实任务系统自动登记（登记靠调用方主动调 register）、未装 hook/cron、未推仓未部署；wake 只落本地 outbox，不冒充已自动进化；price=null、sellable=0、真数未翻。入仓建议 executor/skill/harness2-event-queue-registration-evidence.md。
