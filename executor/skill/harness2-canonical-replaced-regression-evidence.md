# harness2 判定正本替换后回归证据（只本地，未推仓未部署，主席亲推）

判定正本 `trigger-sentry-20261225/trigger_sentry.py` 已由主席亲改整体替换为合流件
（6,482B，sha256 `9524b643…447f5`，与合流候选同哈希；替换前快照 3,979B
sha256 `9332659a…370b2` 在 canonical-snapshot-rollback 格内，可回滚）。
本格对替换后正本本体跑回归（scratch 副本逐件哈希对正本，正本目录状态档不污染），
判定标准跑前写死在 propose.md。

## 实数 22/22 WIN（probe.py 可复跑，复跑仍 22/22）
- 对版：正本=合流件哈希/6,482B；快照=替换前原版且≠正本。
- 原口径：队列缺失/空/损坏 fail-silent 零敲；big 带实物 WAKE 载荷齐、去重不二敲；
  big 无实物静默；未知类型静默；双账检查点 WAKE 只敲一次。
- 新行为：trial 带实物 WAKE 且 trigger/next_step 类型保真（Compose/Reflect）、
  trial 无实物静默；冷却内 big 延迟不记账 pending 可观测、899s 零敲、900s 补敲不吞；
  检查点冷却内延迟过窗口补敲只敲一次；big+trial+检查点混合批一记 WAKE 保全两 id/两 type/检查点；
  重复行只敲一次；多积压（b2+tr1+b3）合批一记。
- 登记真链：register_event 登记 trial 带真实物入队后正本真 WAKE；
  登记无实物被拒且队列 sha 不变。
- 全程正本/快照哈希不变；~/hooks 目标落位不存在，未装机实证。

## 偏差登记（不掩盖）
1. 正本文件头注释仍写「判定正本合流候选（只本地，未装 hook/cron，未改正本）」，
   替换后已过期；改注释会变正本哈希，本格未擅改，交主席裁（改后须重跑本回归对新哈希）。
2. 改进账行 5/13–16/18–20 去向仍写「未改正本」，替换后过期；
   本格已补登行 21 + 教训，旧行去向待销账轮统一更新。

## 诚实边界
本地真样本，未推仓未部署；未装 hook/cron、未拨 enabled；两席互验（静默/真触发）仍欠，
装机仍欠；登记靠收尾方主动调入口，未接任务系统自动登记；
不冒充已自动进化；price=null、sellable=0、真数未翻。
入仓建议 `executor/skill/harness2-canonical-replaced-regression-evidence.md`。
