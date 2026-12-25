# harness2 触发哨装机方案真样本 · 证据（2026-12-25）
方法正本 ../METHOD.md；改进账 ../ledger.md 第 5/6 行；方案 INSTALL-PLAN.md。
## 机制
候选包 candidate/：hook 定义（enabled:false 起步、poll 60s、timeout 60s、delivery main）+ 包装脚本（门铃同制静默/wake/fail-silent）+ 适配器（复用 trigger_sentry.py 判定、路径注入）+ 登记入口（补 queue_path 缺口）。
## 干跑 18/18（run_evidence.py 可复跑，evidence.json）
队列缺失/空队列静默、登记带实物 WAKE 载荷齐、outbox 留痕、冷却抑制、去重不二敲、双账检查点 WAKE 且只敲一次、队列损坏 fail-silent、定义字段/提示词护栏、包装语法、方案关键节、未真装机实证。
## 已知缺口（如实，不藏）
冷却内被抑制事件已记 seen、冷却后不补敲（干跑实证）；trial_completed 登记接受但哨不敲；登记靠收尾方主动调入口，未接任务系统自动登记。三件装机前主席裁，口径见 INSTALL-PLAN.md §6。
## 诚实边界
只本地真样本：假 hook runtime + scratch 队列干跑，未装 hook/cron、未拨 enabled、未推仓、未部署；wake 只落 scratch outbox，不冒充已自动进化；price=null、sellable=0、真数未翻。入仓建议 executor/skill/harness2-trigger-sentry-install-plan-evidence.md。
