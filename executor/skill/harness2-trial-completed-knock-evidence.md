# harness2 试跑完成事件敲门试跑 · 证据（2026-12-25）
方法正本 ../METHOD.md；提改法 propose.md（跑前判定标准写死，sha256 见 results.json）；改进账第14行。
## 真缺口
登记门白名单含 trial_completed 且要求带实物在盘，触发哨（及冷却修复候选）只认
big_task_completed 为敲门候选，trial_completed 记 seen 静默——试跑干完不敲门，
Compose/Reflect/入账/提下一格靠手工串。冒充 big_task 登记会错导 next_step，本格扩判定。
## 改法 A+B（叠冷却修复候选）
A 扩资格：trial_completed 带 artifact_path 同为敲门候选，同享去重/冷却延迟/合批，
无实物仍静默。B 类型保真：trigger/events[].type/event_type 按实际类型，
next_step trial 走 Compose/Reflect（判定过/不过/待补、赢拼装输除名、入账、提下一格），
big 走 Propose，混合批两段齐。候选 trigger_sentry_trial.py 7,547B，compose.patch 为
对冷却修复候选 diff（4,835B）。未改判定正本。
## 试跑实数（probe.py 可复跑，results.json）
同四主场景（单 trial/重复 trial/冷却内 trial 延迟/混合合批）：
- base（冷却修复现状）：WAKE 3 记，被吞 4（每场景 tr1 全静默记 seen），重复0。
- 只A扩资格：WAKE 6 记，被吞0，语义错标 4（trigger/next_step 仍 big_task 通用）。
- 只B类型保真：WAKE 3 记，被吞 4——资格未扩，保真逻辑敲不出来，单件净零。
- A+B：WAKE 6 记，被吞0、重复0、错标0。两件合流才咬住。
边界：冷却内 trial +899s 延迟零敲 pending 可观测、+900s 补敲；混合批 big+trial+
检查点一记 WAKE 保全两 id/两 type/检查点，next_step Propose+Compose/Reflect 两段齐。
守卫 4/4：无实物 trial 静默、未知类型静默、登记门 register trial 带真实物入队后
哨真 WAKE（trigger=trial_completed）、登记无实物/假实物被拒且队列 sha 不变。
回归：原 trigger-sentry 9 场景在 A+B 候选 9/9。
判定 WIN（跑前六标准全过）。
## Compose 去向
候选交主席亲改判定正本（与冷却修复候选合流一次落地）+回读，再按装机方案重跑
干跑后装机；本格未拼装入正本、未装 hook/cron。
## 诚实边界
只本地真样本，未推仓未部署；旧版已记 seen 静默的历史 trial 事件不复活；
登记靠收尾方主动调 register，未接真实任务系统自动登记；同席位出题+改法方向性
疗效，真定版须六弟互验；price=null、sellable=0、真数未翻。
入仓建议 executor/skill/harness2-trial-completed-knock-evidence.md。
