# harness2 判定正本合流候选真样本 · 证据（2026-12-25）
方法正本 ../METHOD.md；提改法 propose.md（跑前四标准写死）；改进账第16行。
## 真缺口
冷却修复候选（第13行）与 trial 敲门候选（第14行）散在两格、带消融开关，
装机干跑（第15行）已换合流候选跑通，但判定正本仍原版；主席亲改要自己拼
两份候选，易拼错。本格合流成一份可整体替换正本的候选件。
## 合流候选
trigger_sentry_merged.py 6,482B sha256 9524b643…447f5：冷却 pending 延迟
不记账+积压合批 + trial 扩资格+类型保真，消融开关硬编码全开删除；
compose.patch 为原版（3,979B）→合流候选完整 diff，可逆。未改正本。
## 试跑实数（probe.py 可复跑，results.json）
- 差分等价 14/14 场景：合流候选 vs trial 候选同序列同注入时刻
  action/reason/wake/状态逐记全等（含冷却899延迟/900补敲、trial冷却延迟、
  多积压合批、检查点延迟过窗口补敲、混合批、重复行、缺失/损坏队列）。
- 原版9场景口径 9/9（冷却理由 suppress→cooldown_deferred 口径变更明记）。
- 非缺口7场景与原版 action 同果；差异只在两缺口修复面。
判定 WIN（跑前四标准全过）。
## Compose 去向
候选交主席亲改判定正本（整体替换 trigger_sentry.py）+回读+两席互验
（静默/真触发）后按装机方案装机；本格未拼装入正本、未装 hook/cron。
## 诚实边界
只本地真样本，未推仓未部署；差分等价证合流无行为漂移，不证判定本身
疗效（疗效在第13/14/15行同席位方向性实数）；六弟互验仍欠；
旧版已吞历史事件不复活；price=null、sellable=0、真数未翻。
入仓建议 executor/skill/harness2-canonical-merge-candidate-evidence.md。
