# harness2 改进账补登销账真样本 · 证据（2026-12-25）
方法正本 ../METHOD.md；承对账格 29/29 抓出 3 偏差，本格闭合。
## 闭合三偏差
1. 去向销账：账 1–4 行「候选补丁交主席亲改」改「已销账：主席亲改落地私仓 NAV-MAP（trialN composed 链入 trial4 版 13,030B，sha256 6d71234d…a55，镜像已同步同 sha）」；六弟新口语集盲测后定版仍欠明记，不冒充定版。
2. 镜像漂移：custom-skills NAV-MAP 已同步 13,030B，私仓/镜像/trial4 composed 三件同 sha 实证。
3. 两格补登：第5行自动触发哨（真跑9/9、读回7/7）、第6行事件登记门（真跑10/10、读回7/7），判定过（本地真样本），未装 hook/cron 明记。
## 实物
改前快照 ledger.before.md 2,770B（可逆锁）；closeout.py 2,383B 幂等（复跑 changed=false）；账现 4,245B sha256 906fa33f…41c7；教训 6→8 条。独立读回 verify_readback.py 10/10 ALL PASS。
## 诚实边界
只本地，未推仓未部署；同席位方向性疗效非独立盲测，六弟盲测仍欠；触发哨/登记门未装 hook/cron，不冒充已自动进化；flips=false、sellable=0、price=null、真数未翻。入仓建议 executor/skill/harness2-ledger-closeout-evidence.md，主席亲推。
