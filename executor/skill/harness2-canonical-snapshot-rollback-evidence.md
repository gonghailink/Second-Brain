# harness2 判定正本亲改前快照与回滚真样本 · 证据（2026-12-25）
方法正本 ../METHOD.md；提改法 propose.md（跑前六标准写死）；改进账第20行。
## 真缺口
合流候选已干跑22/22，下一步主席亲改判定正本整体替换，但亲改前无快照件、
无回滚工具、无回滚实证，违反可逆锁（无回滚点不开工）。本格备齐三件，
只在 scratch 模拟替换/回滚，不改正本、不装 hook/cron。
## 实物
- snapshot/trigger_sentry.py.before-merged 3,979B，sha256 9332659a…370b2，
  与正本 trigger-sentry-20261225/trigger_sentry.py 逐字节同。
- snapshot/manifest.json：源/快照路径、字节、sha256、合流候选 6,482B
  sha256 9524b643…447f5、时刻、用途。
- make_snapshot.py 1,343B / rollback.py 1,469B：回滚验快照对 manifest，
  篡改/缺失 fail-closed 拒绝且目标不动，原子 tmp+rename，恢复后回读哈希。
  主席亲改后若需回滚：rollback.py <正本路径> snapshot/trigger_sentry.py.before-merged snapshot/manifest.json
## 真跑 13/13 ALL PASS（run_evidence.py 可复跑，evidence.json）
快照同哈希/manifest对版；模拟换合流件后哈希=合流件、trial_completed
带实物 WAKE（新行为，换前静默）；篡改快照与缺失快照均 REFUSED 且目标
字节不变；回滚后目标=原正本逐字节、trial 静默（旧行为）、big 带实物
仍 WAKE；二次回滚幂等；全程正本与合流候选源哈希不变；未装 hook 实证。
判定 WIN（跑前六标准全过）。
## 诚实边界
只本地真样本：scratch 模拟替换非主席亲改，正本未动、未装 hook/cron、
未拨 enabled、未推仓未部署；快照备好不等于已亲改/已装机/已自动进化；
主席亲改整体替换+回读+两席互验（静默/真触发）后才装机；
price=null、sellable=0、真数未翻。
入仓建议 executor/skill/harness2-canonical-snapshot-rollback-evidence.md。
