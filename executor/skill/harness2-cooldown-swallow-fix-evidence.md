# harness2 冷却吞事件修复试跑 · 证据（2026-12-25）
方法正本 ../METHOD.md；提改法 propose.md（跑前判定标准写死，sha256 见 results.json）；改进账第13行。
## 真缺口
原 trigger_sentry.py 在冷却判定前已记 seen/last_checkpoint 并落盘，冷却内被抑制的事件/检查点永不补敲（装机方案 §6.1 已登记）。
## 改法 A+B
A 延迟不记账：冷却内候选只记 pending_event_ids/pending_checkpoint，冷却满补敲、敲出才记账。
B 合批补敲：积压多事件+待敲检查点合一记 WAKE，载荷保留首事件 event_id/task/artifact_path，另带 event_ids/events/checkpoint。
候选 trigger_sentry_fixed.py 6,205B；compose.patch 为对原版 diff。未改判定正本。
## 试跑实数（probe.py 可复跑，results.json）
同四场景（单事件延迟/多事件/检查点延迟/检查点后双事件）：
- base 原版：WAKE 6 记，被吞 5（事件4+检查点1），重复0。
- 只A：WAKE 11 记，被吞0，重复0——不吞但逐个补敲、敲击多。
- A+B：WAKE 9 记，被吞0，重复0——合批比只A少敲2记（多事件 4→3、检查点后双事件 3→2）。
边界：+899s 延迟零敲、+900s 补敲；重复 id 行+重启后仍只敲一次（s5）；最小 WAKE 间隔 900s，冷却内零敲。
回归：原 trigger-sentry 9 场景在 A+B 候选 9/9（冷却场景理由 suppress→cooldown_deferred_not_swallowed，口径变更明记）。
判定 WIN（跑前五标准全过）。
## Compose 去向
候选交主席亲改判定正本+回读，再按装机方案重跑干跑后装机；本格未拼装入正本、未装 hook/cron。
## 诚实边界
只本地真样本，未推仓未部署；trial_completed 不敲为另一已知缺口不在本格；旧版已记 seen 吞掉的历史事件不复活（装机新状态无此账）；同席位出题+改法方向性疗效，真定版须六弟互验；price=null、sellable=0、真数未翻。
入仓建议 executor/skill/harness2-cooldown-swallow-fix-evidence.md。
