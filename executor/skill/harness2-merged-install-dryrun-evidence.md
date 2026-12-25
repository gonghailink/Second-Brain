# harness2 合流件装机干跑真样本 · 证据（2026-12-25）
方法正本 ../METHOD.md；提改法 propose.md（跑前五标准写死）；改进账第19行。
## 真缺口
装机干跑重跑（第15行）判定件是带消融开关的 trial 候选；合流候选
（第16行，trigger_sentry_merged.py 6,482B sha256 9524b643…447f5）
去开关成整件后，装机形态从未以合流件本身为判定件干跑。主席亲改
判定正本整体替换后装的正是合流件，装机数不能拿 trial 件冒充。
## 干跑 22/22（run_evidence.py 可复跑，evidence.json）
照装机方案落位表在 scratch 组装候选包六件（定义/包装/适配器/登记
入口/register_event.py/合流件改名 trigger_sentry.py），逐件哈希与
源件对版；定义 enabled:false、poll60s、timeout60s、无时钟注入；
假 hook runtime 真跑：队列缺失/空/损坏 fail-silent 零敲；大任务
WAKE 载荷齐（event_id/type/next_step Propose）；冷却 pending 可观测
未记 seen、899s 零敲、900s 补敲、去重不二敲；trial WAKE 类型保真
（Compose/Reflect）；big+trial 混合批冷却延迟后一记保全两件；
检查点 14:02 窗口冷却中 pending_checkpoint 延迟、14:12 冷却满补敲
只敲一次；outbox 共 5 记。首跑 18/21 系干跑场景时刻设计错
（14:12 已过检查点 5 分钟窗口且未先轮询登记 pending），非合流件
故障；修正场景为窗口内先轮询登记 pending 再补敲后 22/22，如实留痕。
判定 WIN（跑前五标准全过）。
## 诚实边界
只本地干跑：未装 hook/cron（~/hooks 目标落位不存在实证）、未拨
enabled、未改判定正本（正本/合流件源哈希未动）、未推仓未部署；
合流件仍候选，主席亲改判定正本整体替换+回读+两席互验（静默/
真触发）后才装机；登记靠收尾方主动调入口，未接任务系统自动登记；
不冒充已自动进化；price=null、sellable=0、真数未翻。
入仓建议 executor/skill/harness2-merged-install-dryrun-evidence.md。
