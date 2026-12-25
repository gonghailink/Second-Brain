# harness2 装机干跑重跑真样本 · 证据（2026-12-25）
方法正本 ../METHOD.md；提改法 propose.md（跑前判定标准写死）；改进账第5/6/13/14行。
## 机制
装机形态不变（装机方案 candidate 定义/包装/适配器/登记入口），判定件换合流候选
trigger_sentry_trial.py（冷却修复 A+B 叠 trial 敲门 A+B）；假 hook runtime + scratch 队列真跑，
旧判定同场景对照复现两缺口，证明差异来自合流候选不是场景放水。
## 干跑 21/21（run_evidence.py 可复跑，evidence.json）
缺失/空队列静默、大任务 WAKE 载荷齐、冷却内 pending 可观测未记 seen、
+899s 零敲 +900s 补敲、去重不二敲、trial WAKE 类型保真、检查点只敲一次、
队列损坏 fail-silent、big+trial 混合批一记保全、旧版两缺口复现、
定义 disabled/字段/护栏、包装语法、未真装机实证。
## 判定
WIN（跑前四标准全过）：装机方案 §6 两缺口在装机形态下闭合，余项不回退。
## 诚实边界
只本地干跑：未装 hook/cron、未拨 enabled、未改判定正本、未推仓未部署；
合流候选仍候选，主席亲改判定正本+回读+两席互验（静默/真触发）后才装机；
登记靠收尾方主动调入口，未接任务系统自动登记；不冒充已自动进化；
price=null、sellable=0、真数未翻。
入仓建议 executor/skill/harness2-install-dryrun-rerun-evidence.md。
