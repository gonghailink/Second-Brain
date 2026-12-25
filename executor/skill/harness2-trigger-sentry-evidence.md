# harness2 自动触发哨真样本 · 证据（2026-12-25）
方法正本 ../METHOD.md；改进账 ../ledger.md。补 trial1 诚实边界「自动触发未装」一格。
## 机制
trigger_sentry.py 静默查事件队列 event-queue.jsonl：大任务收尾带实物路径才 WAKE 提改法；双账检查点（偶数点后5分钟内）WAKE 翻改进账；无事件零敲击；同事件去重；冷却900秒防连敲；队列缺失/损坏 fail-silent 不敲。wake 写本地 wake-outbox.jsonl 带 next_step（翻账提改法）。
## 真跑 9/9 ALL PASS（run_evidence.py 可复跑，evidence.json）
无事件静默 / 大任务带实物WAKE / 同事件去重 / 冷却抑制 / 无实物不敲 / 检查点WAKE / 检查点只敲一次 / 队列损坏fail-silent / 队列缺失fail-silent。独立读回 verify_readback.py 7/7。
## 诚实边界
只本地真样本，未装 hook/cron（装哨须主席当窗操作+两席互验静默与真触发），未推仓未部署；wake 只落本地 outbox，不冒充已自动进化；事件队列靠任务收尾登记，未接真实任务系统；price=null、sellable=0、真数未翻。入仓建议 executor/skill/harness2-trigger-sentry-evidence.md。
