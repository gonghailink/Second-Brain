# harness2 改进账对账真样本 · 证据（2026-12-25）
方法正本 ../METHOD.md；改进账 ../ledger.md（2,770B）。脚本 reconcile.py 实读账本四行与 trial1–4 results.json 逐件对账，evidence.json 留档。
## 对账结果 29/29 PASS
- 四行实数与白载逐字对 results：17/25→23/25（15,389B→4,632B）、26/28→28/28（4,686B→0B）、23/28→27/28（9,105B→984B）、24/28→28/28（3,936B→0B）；判定全 WIN/过（方向性）。
- queries.json 四件 sha 与 results 登记一致；propose/evidence/compose.patch 四格齐。
- 拼装链三环 sha+字节对平：trial1 composed= trial2 nav_map、trial2=trial3、trial3=trial4；教训 6 条在账。
## 偏差登记 3 条（不掩盖，待主席销账/同步）
1. 账去向过期：四行仍写「候选补丁交主席亲改」，但私仓 nexus-skills NAV-MAP 已 13,030B、与 trial4 composed 同 sha——已亲改落地，账未销账。
2. 镜像漂移：custom-skills/flash-ignition/NAV-MAP.md 仍 11,973B 旧版，与私仓不一致，待同步。
3. 两格未入账：trigger-sentry 与 event-queue-registration 有证据但改进账无行，待补登。
## 诚实边界
只本地只读对账，未改账本/私仓/镜像，未推仓未部署；同席位试跑方向性疗效非独立盲测，六弟新口语集盲测仍欠；flips=false、sellable=0、price=null、真数未翻。入仓建议 executor/skill/harness2-ledger-reconciliation-evidence.md。
